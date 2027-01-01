import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';
import { GraphicOrigin, TemplateLibrary } from '../models/templateLibrary';
import { AdventureService } from '../services/adventure.service';
import { JsonObject, asRecord, containsEngineExpression, containsInnerTemplateUse, containsLibraryTemplate, needsExpansion, str, usesNewOperations } from '../utils';
import { ConfigurationProblem, SectionDevice, checkConfiguration } from '../engine/configuration-check';
import type { VariablesMotor } from '../engine/snake-engine';
import { EngineLoaderService } from '../engine/engine-loader.service';
import { VariableRegistry, buildVariableRegistry } from './variable-registry';
import { TemplateEntry, TemplateRename, applyTemplateRenames, collectTemplateEntries } from './template-registry';
import { ConvertedTemplate } from './template-conversion';
import { ConfigurationTools } from '../engine/engine-loader.service';
import { GraphicStyles, stylesInEffect, usesEffectSettings, usesStyles } from '../models/graphicStyles';
import { usesColorFormulas } from '../models/colorFormula';
import { SectionAppearance, usesGraphics } from '../models/sectionGraphics';
import { LibrarySource, replacePublicReferences } from '../models/templateUse';
import type { GlobalAdventure } from '../models/globalAdventure';
import { ModelSnapshot } from '../map-test/model-snapshot';

/**
 * What the editors of one adventure share: provided by EditAdventureComponent, so every editor nested in it injects
 * the one of the adventure being edited.
 */
/** Public template `from` replaced by `to` in one map (all its devices), or in the general configuration (null). */
export interface PublicReplacement {
  mapIndex: number | null;
  from: string;
  to: string;
}

/** A copy of the configuration with each replacement applied to its level. */
export function applyReplacements<T extends object>(configuration: T, replacements: readonly PublicReplacement[]): T {
  const copy = structuredClone(configuration) as T & { general_configurations?: unknown; custom_maps?: unknown[] };
  for (const { mapIndex, from, to } of replacements) {
    if (mapIndex === null) {
      copy.general_configurations = replacePublicReferences(copy.general_configurations, from, to).value;
    } else if (Array.isArray(copy.custom_maps)) {
      copy.custom_maps[mapIndex] = replacePublicReferences(copy.custom_maps[mapIndex], from, to).value;
    }
  }
  return copy;
}

/** The configuration's maps, or none. */
const mapsOf = (configuration: object): unknown[] => {
  const list = asRecord(configuration)['custom_maps'];
  return Array.isArray(list) ? list : [];
};
/** The id the editor gave a map or the global section. */
const editorId = (section: unknown) => str(asRecord(asRecord(section)['_editor'])['id']);

/** A template copied from an unused graphic, in a saved section: a map by its id, or the global one (null). */
interface CopiedGraphic {
  map: string | null;
  device: SectionDevice;
  name: string;
  origin: GraphicOrigin;
}

/** The sections being written into the model for a moment, to read the JSON that saving them would give. */
export interface SectionDraft {
  /** Has an object that is not in the model put back afterwards: called before writing into it. */
  keep(object: object): void;
  /** A template the section renamed: its uses follow in the JSON. */
  rename(rename: TemplateRename): void;
}

/** A section of the editor with edits that are not saved. */
export interface UnsavedSection {
  /** Its host's key, unique among the sections on screen. */
  key: string;
  /** How the editor names it. */
  label: string;
  /** True for a section of the selected map, false for a global one. */
  map: boolean;
  /** Drops its edits. */
  revert(): void;
  /** Whether its values could be saved. */
  valid(): boolean;
  /** Writes its edits into the model, without the other effects of a save (see `AdventureContext.draft`). */
  write(draft: SectionDraft): void;
}

/** A question waiting for the author: whether the changes of these sections can be discarded. */
export interface DiscardRequest {
  sections: readonly UnsavedSection[];
  answer(discard: boolean): void;
}

/** A key the game does not read, for expanding a value next to the configuration. */
const PENDING_KEY = '_editor_value';

@Injectable()
export class AdventureContext {
  /** The variables the adventure uses, as last saved. */
  readonly registry = signal(new VariableRegistry([]));
  /** The templates the adventure defines, as last saved. */
  readonly templates = signal<readonly TemplateEntry[]>([]);
  /** The configuration as last loaded or saved (template previews resolve against it). */
  readonly configuration = signal<object>({});

  /** What the game would reject in the configuration, as last checked; empty when the engine cannot check it. */
  readonly problems = signal<readonly ConfigurationProblem[]>([]);
  private readonly loader = inject(EngineLoaderService);
  private checks = 0;

  /**
   * The configuration as the game would receive it: library references expanded by the API. Null until the first
   * expansion arrives, and after one failed; while a new one loads, the last one stays.
   */
  readonly expanded = signal<object | null>({});
  /** The configuration as stored by the server, with the dependency lists it computed. */
  readonly stored = signal<object>({});
  /** The adventure's database id, for expanding; null when there is none to ask about. */
  adventureId: string | null = null;
  private expansions = 0;
  private warned = false;
  /** The configuration as last loaded or saved: unlike `configuration`, without what a failed save or a change of version left in the editor. */
  readonly saved = signal<object>({});
  /** The last configuration sent to expand, and its answer. */
  private expansion: { configuration: object; expanded: Promise<object | null> } | null = null;
  /** Why the last expansion failed, as the API said it; null when it did not. */
  readonly expansionError = signal<string | null>(null);
  private readonly adventures = inject(AdventureService, { optional: true });
  private readonly toastr = inject(ToastrService, { optional: true });

  /** Rebuilds what depends on the configuration, after it is loaded or saved. */
  update(configuration: object): void {
    this.registry.set(buildVariableRegistry(configuration));
    this.templates.set(collectTemplateEntries(configuration));
    this.configuration.set(configuration);
    // without library references nor inner templates there is nothing for the API to expand
    if (!needsExpansion(configuration)) {
      this.expanded.set(configuration);
    }
  }

  setStored(configuration: unknown): void {
    this.stored.set(asRecord(configuration));
  }

  /**
   * The library templates the section (a map by its index, or null for the global one) used when last saved: the ones
   * it may keep using when they are disabled.
   */
  storedDependencies(mapIndex: number | null, kind: LibrarySource = 'user'): ReadonlySet<string> {
    const stored = asRecord(this.stored());
    let section = asRecord(stored['general_configurations']);
    if (mapIndex !== null) {
      const id = editorId(mapsOf(this.configuration())[mapIndex]);
      section = asRecord(mapsOf(stored).find(map => id !== null && editorId(map) === id));
    }
    const list = section['template_dependency_list'];
    return new Set((Array.isArray(list) ? list : [])
      .filter((entry: unknown) => (str(asRecord(entry)['kind']) ?? 'user') === kind)
      .flatMap((entry: unknown) => str(asRecord(entry)['id']) ?? []));
  }

  /** Updates what depends on the configuration, expands it, and checks what the game would receive. */
  async refresh(configuration: object): Promise<void> {
    this.update(configuration);
    if (containsEngineExpression(configuration)) {
      void this.loader.warnIfUnsupported('variables');
    }
    if (usesNewOperations(configuration)) {
      void this.loader.warnIfUnsupported('operations');
    }
    if (usesGraphics(configuration)) {
      void this.loader.warnIfUnsupported('graphics');
    }
    const run = ++this.expansions;
    const expansion = this.expand(configuration);
    this.expansion = { configuration, expanded: expansion };
    const expanded = await expansion;
    if (run !== this.expansions) {
      return;
    }
    this.expanded.set(expanded);
    // the shapes of library templates count too
    if (usesStyles(expanded ?? configuration)) {
      void this.loader.warnIfUnsupported('styles');
    }
    if (usesEffectSettings(expanded ?? configuration)) {
      void this.loader.warnIfUnsupported('effectSettings');
    }
    if (usesColorFormulas(expanded ?? configuration)) {
      void this.loader.warnIfUnsupported('colorFormulas');
    }
    if (expanded === null) {
      this.problems.set([]);
      return;
    }
    // the variables used inside library templates count too
    this.registry.set(buildVariableRegistry(expanded));
    await this.check(expanded);
  }

  /** `saved` as the game would receive it, or null when the API could not expand it. Asked for once per configuration. */
  async expandSaved(): Promise<object | null> {
    const configuration = this.saved();
    if (this.expansion?.configuration !== configuration) {
      this.expansion = { configuration, expanded: this.expand(configuration) };
    }
    const expansion = this.expansion;
    const expanded = await expansion.expanded;
    if (expanded === null && this.expansion === expansion) {
      this.expansion = null; // asked for again the next time
    }
    return expanded;
  }

  /** The configuration as the game would receive it, or null when the API could not expand it (warned once). */
  async expand(configuration: object): Promise<object | null> {
    if (!needsExpansion(configuration)) {
      return configuration;
    }
    if (this.adventures === null || this.adventureId === null) {
      return null;
    }
    try {
      const response = await firstValueFrom(this.adventures.expandConfiguration(this.adventureId, configuration));
      this.warned = false;
      this.expansionError.set(null);
      return response.configuration;
    } catch (error) {
      const message = error instanceof HttpErrorResponse ? str(asRecord(error.error)['message']) : null;
      this.expansionError.set(message);
      if (!this.warned) {
        this.warned = true;
        this.toastr?.warning(message ?? 'Previews and checks are not available.', 'The templates could not be expanded');
      }
      return null;
    }
  }

  /**
   * What resolving a value needs: the expanded configuration and the value as the game reads it. A value with library
   * references is expanded together with the configuration. Null while either is not available.
   */
  async resolvable(value: unknown): Promise<{ configuration: object; value: unknown } | null> {
    // an inner template is known only inside its container: a use of one alone cannot be resolved
    if (containsInnerTemplateUse(value)) {
      return null;
    }
    if (!containsLibraryTemplate(value)) {
      const configuration = this.expanded();
      return configuration === null ? null : { configuration, value };
    }
    const expanded = await this.expand({ ...this.configuration(), [PENDING_KEY]: value });
    if (expanded === null) {
      return null;
    }
    const { [PENDING_KEY]: rewritten, ...configuration } = expanded as Record<string, unknown>;
    return { configuration, value: rewritten };
  }

  /** The variables already calculated, for one expanded configuration. */
  private variables: { configuration: object | null; byPlace: Map<string, Promise<Partial<VariablesMotor> | null>> } = { configuration: null, byPlace: new Map() };

  /**
   * The values the game's and the map's variables have when the map of a section starts (the first map, for a global
   * section; the desktop, for a general one), as last loaded or saved. Null when they cannot be known. They are
   * calculated once per configuration, so what the game draws at random (a map's colour) is the same in every preview.
   */
  graphicVariables(mapIndex: number | null, device: SectionDevice): Promise<Partial<VariablesMotor> | null> {
    const configuration = this.expanded();
    if (configuration === null) {
      return Promise.resolve(null);
    }
    if (this.variables.configuration !== configuration) {
      this.variables = { configuration, byPlace: new Map() };
    }
    const options = { mapa: (mapIndex ?? 0) + 1, dispositivo: device === 'mobile' ? device : 'desktop' } as const;
    const key = `${options.mapa}|${options.dispositivo}`;
    let variables = this.variables.byPlace.get(key);
    if (variables === undefined) {
      variables = this.loader.loadGraphicsTools().then(tools => tools?.variablesIniciales(configuration, options) ?? null).catch(() => null);
      this.variables.byPlace.set(key, variables);
    }
    return variables;
  }

  /**
   * The `appearance` of the sections that count where a section sets none, as last loaded or saved, with templates
   * applied: its profile's, then those of the sections read after it (a general section is followed by general ones).
   * Null without engine 1.3.0 or while the configuration cannot be expanded.
   */
  inheritedAppearances(mapIndex: number | null, device: SectionDevice): Promise<SectionAppearance[] | null> {
    return this.appearances(mapIndex, device, false);
  }

  /**
   * The styles in effect in a section (`appearance.graphic_styles`) as last loaded or saved, with templates applied:
   * each setting from the first section that has it. Null when the engine cannot resolve them.
   */
  async graphicStyles(mapIndex: number | null, device: SectionDevice): Promise<JsonObject | null> {
    const appearances = await this.appearances(mapIndex, device, true);
    return appearances === null ? null
      : stylesInEffect(appearances.map(({ appearance }) => new GraphicStyles(asRecord(appearance)['graphic_styles'])));
  }

  /** The `appearance` of a section, with its own or without it, and of those read after it. */
  private async appearances(mapIndex: number | null, device: SectionDevice, withOwn: boolean): Promise<SectionAppearance[] | null> {
    const configuration = this.expanded();
    const tools = await this.tools();
    if (configuration === null || tools === null) {
      return null;
    }
    const copy = structuredClone(asRecord(configuration));
    const maps: unknown[] = Array.isArray(copy['custom_maps']) ? copy['custom_maps'] : [];
    const own = asRecord(asRecord(mapIndex === null ? copy['general_configurations'] : maps[mapIndex])[device]);
    if (!withOwn) {
      delete own['appearance'];
    }
    try {
      const resolved = tools.resolve(copy, { mapa: (mapIndex ?? 0) + 1, dispositivo: device === 'mobile' ? device : 'desktop' });
      const global = asRecord(resolved.general_configurations);
      const map = mapIndex === null ? null : asRecord(resolved.custom_map);
      const played = device === 'general' ? [] : [device];
      return [
        { source: "this section's profile", profile: true, section: (map ?? global)[device] },
        ...(map === null ? [] : played.map(() => ({ source: "the map's general section", section: map['general'] }))),
        ...(map === null ? [] : played.map(name => ({ source: `the adventure's ${name} section`, section: global[name] }))),
        ...(map === null && device === 'general' ? [] : [{ source: "the adventure's general section", section: global['general'] }])
      ].map(({ section, ...rest }) => ({ ...rest, appearance: asRecord(section)['appearance'] }));
    } catch {
      return null;
    }
  }

  /** The sections with edits that are not saved, registered by their hosts. */
  readonly unsavedSections = signal<readonly UnsavedSection[]>([]);

  /** Adds or updates a section with edits; null removes it. */
  setUnsaved(key: string, section: UnsavedSection | null): void {
    this.unsavedSections.update(list => {
      const index = list.findIndex(entry => entry.key === key);
      if (index < 0) {
        return section === null ? list : [...list, section];
      }
      return section === null ? list.filter(entry => entry.key !== key) : list.map((entry, i) => i === index ? section : entry);
    });
  }

  private readonly pendingSaves = signal(0);
  /** A save has not been answered. */
  readonly saving = computed(() => this.pendingSaves() > 0);
  /** The last save failed: the editor's model holds what the server does not. */
  readonly saveFailed = signal(false);

  saveStarted(): void {
    this.pendingSaves.update(n => n + 1);
  }

  saveEnded(saved: boolean): void {
    this.pendingSaves.update(n => Math.max(0, n - 1));
    this.saveFailed.set(!saved);
  }

  /** Forgets the saves of the adventure edited before. */
  resetSaves(): void {
    this.pendingSaves.set(0);
    this.saveFailed.set(false);
  }

  /** The editor's model holds something the server does not: a failed save, or template versions changed. */
  readonly modelUnsaved = computed(() => this.saveFailed() || this.replaced().length > 0);

  /** Why a map cannot be tested now, or null when it can. What is not saved does not matter: a test includes it. */
  readonly testBlocked = computed((): string | null => this.saving() ? 'Saving: Test is available when it is done.' : null);

  /**
   * The configuration that saving these sections would give, for a test. They write into the model, which is put back
   * in the same step: nothing is saved, and no component sees the values meanwhile.
   */
  draft(adventure: GlobalAdventure, sections: readonly UnsavedSection[]): object {
    const snapshot = new ModelSnapshot(adventure);
    const renames: TemplateRename[] = [];
    try {
      const draft: SectionDraft = { keep: object => snapshot.keep(object), rename: rename => renames.push(rename) };
      sections.forEach(section => section.write(draft));
      // a copy: the JSON can share objects with the model
      return applyTemplateRenames(adventure.getSnakeParams(), renames);
    } finally {
      snapshot.restore();
    }
  }

  /** The question being asked, shown by `discard-changes-dialog`. */
  readonly discardRequest = signal<DiscardRequest | null>(null);

  /** Asks the author whether the changes of these sections can be discarded. */
  confirmDiscard(sections: readonly UnsavedSection[]): Promise<boolean> {
    this.discardRequest()?.answer(false);
    return new Promise(resolve => {
      const request: DiscardRequest = {
        sections,
        answer: discard => {
          if (this.discardRequest() === request) {
            this.discardRequest.set(null);
          }
          resolve(discard);
        }
      };
      this.discardRequest.set(request);
    });
  }

  private renames: TemplateRename[] = [];

  /** Asks to rename a template's uses on the next save (a section saved a renamed template). */
  renameOnSave(rename: TemplateRename): void {
    this.renames.push(rename);
  }

  /** The renames asked since the last save, once. */
  takeRenames(): TemplateRename[] {
    const renames = this.renames;
    this.renames = [];
    return renames;
  }

  /** The public template versions changed in the editor and not saved yet. */
  readonly replaced = signal<readonly PublicReplacement[]>([]);

  private conversions: ConvertedTemplate[] = [];

  /** Asks to point the uses of converted templates at their user templates on the next save. */
  convertOnSave(converted: readonly ConvertedTemplate[]): void {
    this.conversions.push(...converted);
  }

  /** The conversions asked since the last save, once. */
  takeConversions(): ConvertedTemplate[] {
    const conversions = this.conversions;
    this.conversions = [];
    return conversions;
  }

  private copies: CopiedGraphic[] = [];
  private readonly taken = new WeakSet<GraphicOrigin>();

  /** A section was saved with these templates: the unused graphics copied into them are used once the adventure is saved. */
  useGraphicsOnSave({ mapIndex, device }: { mapIndex: number | null; device: SectionDevice }, templates: TemplateLibrary): void {
    const map = mapIndex === null ? null : editorId(mapsOf(this.configuration())[mapIndex]);
    const invalid = templates.invalid();
    this.copies = [
      ...this.copies.filter(copy => copy.map !== map || copy.device !== device),
      ...templates.definitions.flatMap(definition => definition.origin === null || invalid.has(definition) ? []
        : [{ map, device, name: definition.name, origin: definition.origin }])
    ];
  }

  /** The unused graphics a saved configuration has as templates, once. The others wait for the next save. */
  takeUsedGraphics(saved: object): GraphicOrigin[] {
    const isSaved = ({ map, device, name }: CopiedGraphic) => {
      const level = map === null ? asRecord(saved)['general_configurations'] : mapsOf(saved).find(entry => editorId(entry) === map);
      const templates = asRecord(asRecord(level)[device])['define_templates'];
      return [templates].flat().some(entry => asRecord(entry)['template_name'] === name);
    };
    const used = this.copies.filter(copy => !this.taken.has(copy.origin) && isSaved(copy)).map(({ origin }) => origin);
    used.forEach(origin => this.taken.add(origin));
    return used;
  }

  /** The engine's resolver and schema, or null without engine 1.3.0 (see EngineLoaderService). */
  tools(): Promise<ConfigurationTools | null> {
    return this.loader.loadConfigurationTools();
  }

  /**
   * Checks the configuration with the engine's resolver and schema (engine 1.3.0 or later), without blocking anything:
   * the problems are shown next to the fields. A later check wins over an earlier one still running.
   */
  async check(configuration: object): Promise<void> {
    const check = ++this.checks;
    const tools = await this.loader.loadConfigurationTools();
    if (check === this.checks) {
      this.problems.set(tools === null ? [] : checkConfiguration(configuration, tools));
    }
  }
}
