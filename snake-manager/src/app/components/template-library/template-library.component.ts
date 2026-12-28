import { JsonPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, forwardRef, inject, input, output, signal, untracked } from '@angular/core';
import {
  TEMPLATE_KINDS, TemplateDefinition, TemplateKind, TemplateLibrary, findInnerTemplateUses, initialTemplateBody, isGraphicKind, isGraphicPartKind,
  isReservedTemplateName, kindLabel,
  reachedInnerTemplates, renameInnerTemplateUses
} from 'src/app/models/templateLibrary';
import { AdventureContext } from 'src/app/variables/adventure-context';
import { EmitEvent } from 'src/app/models/EmitEvent';
import { eEmitEvent } from 'src/app/enums/eEmitEvent';
import { EventBusService } from 'src/app/services/event-bus.service';
import { UserTemplateService } from 'src/app/services/user-template.service';
import { CONVERTIBLE_KINDS, ConversionPlan, planConversion } from 'src/app/variables/template-conversion';
import { FlattenRename } from 'src/app/variables/flatten-templates';
import { InnerTemplateEntry, UserTemplateType } from 'src/app/models/userTemplate';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { findTemplateUses } from 'src/app/variables/template-registry';
import { TemplateDefinitionEditorComponent } from '../template-definition-editor/template-definition-editor.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { SectionContext, SectionGraphicLibrary } from '../section-parameters/section-context';
import { GeneratedGraphic } from 'src/app/models/graphicGeneration';
import { GraphicGenerationService } from 'src/app/services/graphic-generation.service';
import { asRecord } from 'src/app/utils';
import { InnerTemplateScope } from '../template-definition-editor/inner-template-scope';

/** What an inner template is promoted to: a map template of the section, or a user template. */
type PromotionTarget = 'map' | 'user';

/** Whether a body fits a value type, for "give it a type" (the schema checks the node types). */
type FitCheck = (kind: string, value: unknown) => boolean;

/**
 * A section's templates (`define_templates`): add one with a name and a type, edit its body with the type's editor and
 * mark fields as parameters; rename or remove it (its uses are listed first, and renamed on save). Untyped templates are
 * kept read-only and can be given a type their body fits. Edits the library in place.
 * With `container`, the library is that template's inner templates: their uses are looked for, and renamed at once,
 * in the container only.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JsonPipe, forwardRef(() => TemplateDefinitionEditorComponent), TemplatedBadgeComponent],
  selector: 'app-template-library',
  templateUrl: './template-library.component.html'
})
export class TemplateLibraryComponent {
  readonly library = input.required<TemplateLibrary>();
  readonly key = input.required<string>();
  /** The template whose inner templates the library holds; null for a section's templates. */
  readonly container = input<TemplateDefinition | null>(null);
  /** The types a new template can have; none: no template can be added (the ones held are still shown). */
  readonly kinds = input<readonly TemplateKind[]>(TEMPLATE_KINDS);
  readonly changed = output<void>();

  private readonly adventure = inject(AdventureContext, { optional: true });
  private readonly section = inject(SectionContext, { optional: true });
  /** The container's editor's scope, for inner templates. */
  private readonly scope = inject(InnerTemplateScope, { optional: true });
  private readonly userTemplates = inject(UserTemplateService);
  private readonly events = inject(EventBusService);
  private readonly toastr = inject(ToastrService, { optional: true });
  readonly kindLabel = kindLabel;
  readonly isGraphic = isGraphicKind;
  readonly isReserved = isReservedTemplateName;

  private readonly revision = signal(0);
  readonly definitions = computed(() => { this.revision(); return [...this.library().definitions]; });
  readonly invalid = computed(() => { this.revision(); return this.library().invalid(); });
  /** Checks bodies against the engine's schema, once loaded. */
  private readonly fits = signal<FitCheck | null>(null);

  // ---------- generated graphics ----------

  private readonly generator = inject(GraphicGenerationService);
  /** The graphics generated here; until the section is saved, only this list knows them. */
  private readonly generated = signal<readonly TemplateDefinition[]>([]);
  private readonly unsaved = computed(() => {
    const place = this.section?.place();
    const saved = new Set((this.adventure?.templates() ?? [])
      .filter(entry => entry.mapIndex === place?.mapIndex && entry.device === place.device).map(entry => entry.name));
    const definitions = this.definitions();
    return this.generated().filter(definition => definitions.includes(definition) && !saved.has(definition.name));
  });

  /** A place of the section may use it by its name, and only saved uses are renamed. */
  isUnsaved(definition: TemplateDefinition): boolean {
    return this.unsaved().includes(definition);
  }

  /** Graphics are generated for the templates of a section of an adventure. */
  readonly generates = computed(() => this.container() === null && this.adventure !== null && this.section !== null);

  private readonly graphicLibrary: SectionGraphicLibrary = {
    taken: name => this.library().definitions.some(definition => definition.name === name)
      || (this.section?.templateOptions().some(option => option.source === undefined && option.name === name) ?? false),
    addGraphics: (graphics, generation) => {
      const definitions = graphics.map(graphic => {
        const definition = TemplateDefinition.create(graphic.name, graphic.template_type, graphic.template);
        definition.inner = TemplateLibrary.from(graphic.inner_templates, true);
        definition.description = graphic.description;
        definition.editorExtra['parameters'] = structuredClone(graphic.parameter_info);
        definition.origin = { generation, type: graphic.template_type };
        return definition;
      });
      this.generated.update(list => [...list, ...definitions]);
      definitions.forEach(definition => this.added(definition));
    },
    holds: ({ generation, type }) => this.definitions().some(({ origin }) => origin?.generation === generation && origin.type === type),
    unsaved: () => this.unsaved().map(definition => ({
      name: definition.name, kind: definition.kind, parameters: definition.parameters, perDevice: false,
      content: { body: definition.value, inner: definition.inner.validValues(), info: definition.parameterInfo }
    }))
  };

  constructor() {
    effect(() => {
      const library = this.generates() ? this.graphicLibrary : null;
      if (library !== null) {
        untracked(() => this.section?.ownLibrary.set(library));
      }
    });
    inject(DestroyRef).onDestroy(() => {
      if (this.generates()) {
        this.section?.ownLibrary.set(null);
      }
    });
  }

  generate(): void {
    this.generator.open({ library: this.graphicLibrary });
  }

  createVariant(definition: TemplateDefinition): void {
    const base: GeneratedGraphic = {
      template_type: definition.kind as GeneratedGraphic['template_type'], name: definition.name, description: definition.description,
      template: definition.value, inner_templates: definition.inner.validValues() as InnerTemplateEntry[], parameter_info: definition.parameterInfo
    };
    this.generator.open({ library: this.graphicLibrary, base: structuredClone(base) });
  }

  /** The types an untyped template's body fits. */
  fittingKinds(definition: TemplateDefinition): string[] {
    this.loadFits();
    const fits = this.fits();
    return fits === null ? [] : TEMPLATE_KINDS.map(k => k.kind).filter(kind => fits(kind, definition.value));
  }

  private fitsRequested = false;

  /** Loads the schema check on first need (an untyped template is shown). */
  private loadFits(): void {
    if (this.fitsRequested || this.adventure === null) {
      return;
    }
    this.fitsRequested = true;
    void this.adventure.tools().then(tools => {
      if (tools !== null) {
        this.fits.set((kind, value) => kind === 'number'
          ? typeof value === 'number'
          : tools.validator.hasDefinition(kind) && tools.validator.validate(kind, value, { partial: true }).length === 0);
      }
    });
  }

  /**
   * The templates shown open; those loaded start collapsed, and one just added starts open so it can be edited (their
   * editors stay rendered, only hidden, and the name is read-only). One with an empty or repeated name is shown open,
   * since its name must be fixed.
   */
  private readonly opened = signal<ReadonlySet<TemplateDefinition>>(new Set());

  isOpen(definition: TemplateDefinition): boolean {
    return this.opened().has(definition) || this.invalid().has(definition);
  }

  toggle(definition: TemplateDefinition): void {
    this.opened.update(open => {
      const next = new Set(open);
      if (!next.delete(definition)) {
        next.add(definition);
      }
      return next;
    });
  }

  add(name: string, kind: string): void {
    this.added(TemplateDefinition.create(name.trim(), kind, initialTemplateBody(kind), this.library().ofInnerTemplates));
  }

  rename(definition: TemplateDefinition, input: HTMLInputElement): void {
    const name = input.value.trim();
    const uses = this.uses(definition.name);
    const container = this.container();
    const when = container === null ? 'when the section is saved' : 'now';
    if (uses.length > 0 && name !== definition.name &&
      !confirm(`Rename "${definition.name}" to "${name}"? Its uses are renamed too ${when}:\n${uses.join('\n')}`)) {
      input.value = definition.name;
      return;
    }
    if (container !== null && uses.length > 0) {
      // the editors of a map-section body keep their own copy: written first, then read again
      this.section?.beforeSave.forEach(apply => apply());
      renameInnerTemplateUses(container, definition.name, name);
      this.scope?.reload();
    }
    definition.name = name;
    this.edited();
  }

  remove(definition: TemplateDefinition): void {
    const uses = this.uses(definition.name);
    const message = uses.length > 0
      ? `Remove "${definition.name}"? These uses would no longer find it:\n${uses.join('\n')}`
      : `Remove "${definition.name}"?`;
    if (confirm(message)) {
      this.library().definitions = this.library().definitions.filter(d => d !== definition);
      this.edited();
    }
  }

  giveType(definition: TemplateDefinition, kind: string): void {
    if (kind !== '') {
      definition.kind = kind;
      this.edited();
    }
  }

  // ---------- conversion into a user template ----------

  /** The conversion being confirmed; null: none. */
  readonly conversion = signal<{ definition: TemplateDefinition; name: string; plan: ConversionPlan } | null>(null);
  readonly converting = signal(false);

  /** Offered for the types a user template can have, inside an adventure. */
  convertible(definition: TemplateDefinition): boolean {
    return this.container() === null && this.adventure !== null && definition.kind !== null && CONVERTIBLE_KINDS.includes(definition.kind);
  }

  async startConversion(definition: TemplateDefinition): Promise<void> {
    try {
      await this.userTemplates.ensureLoaded();
    } catch {
      this.toastr?.error('Your templates could not be loaded.', 'Conversion failed');
      return;
    }
    this.plan(definition, definition.name);
  }

  plan(definition: TemplateDefinition, name: string): void {
    const place = this.section?.place() ?? { mapIndex: null, device: 'general' as const };
    const plan: ConversionPlan = this.section?.hasUnsavedChanges()
      ? { template: null, brought: [], renames: [], disabled: [], error: 'Save or cancel the changes of this section first.' }
      : planConversion(this.adventure?.configuration() ?? {}, { name: definition.name, ...place }, name, this.userTemplates.templates());
    this.conversion.set({ definition, name, plan });
  }

  cancelConversion(): void {
    this.conversion.set(null);
  }

  /**
   * Enables what must be enabled, creates the user template (with what it uses as inner templates) and saves the
   * adventure with its uses pointing at it. The templates it uses stay in the section.
   */
  async convert(): Promise<void> {
    const conversion = this.conversion();
    const template = conversion?.plan.template ?? null;
    if (conversion === null || template === null || conversion.plan.error !== null || this.converting()) {
      return;
    }
    this.converting.set(true);
    try {
      for (const disabled of conversion.plan.disabled) {
        await firstValueFrom(this.userTemplates.update(disabled._id, { enabled: true }));
      }
      const created = await firstValueFrom(this.userTemplates.create({ description: '', ...template }));
      // the editors need the new template before they reload; the save goes on without it
      await this.userTemplates.reload().catch(() => this.toastr?.warning('Your templates could not be reloaded.'));
      const place = this.section?.place() ?? { mapIndex: null, device: 'general' as const };
      this.adventure?.convertOnSave([{ name: conversion.definition.name, mapIndex: place.mapIndex, device: place.device, id: created._id }]);
      this.conversion.set(null);
      this.events.emit(new EmitEvent(eEmitEvent.updateJson, null));
    } catch (error) {
      const message = error instanceof HttpErrorResponse ? (error.error as { message?: string } | null)?.message : undefined;
      this.toastr?.error(message ?? 'The template could not be converted.', 'Conversion failed');
    } finally {
      this.converting.set(false);
    }
  }

  /** A rename in words: `"edge" of "safe" becomes "safe__edge"`. */
  renameText(rename: FlattenRename): string {
    return rename.inner === null
      ? `"${rename.template}" becomes "${rename.name}"`
      : `"${rename.inner}" of "${rename.template}" becomes "${rename.name}"`;
  }

  // ---------- promoting an inner template ----------

  /** The section's template list, for an inner template list inside it (promotion to a map template). */
  private readonly sectionLibrary = inject(TemplateLibraryComponent, { skipSelf: true, optional: true });

  /** What an inner template can be promoted to: a map template inside an adventure, a user template inside one. */
  promotions(definition: TemplateDefinition): PromotionTarget[] {
    // a part of a graphic means nothing outside it
    if (this.container() === null || !definition.readable || definition.kind === null || isGraphicPartKind(definition.kind)) {
      return [];
    }
    if (this.adventure !== null) {
      return this.sectionLibrary === null ? [] : ['map'];
    }
    return CONVERTIBLE_KINDS.includes(definition.kind) ? ['user'] : [];
  }

  /** The promotion being confirmed; null: none. */
  readonly promotion = signal<{ definition: TemplateDefinition; target: PromotionTarget; name: string; error: string | null } | null>(null);

  startPromotion(definition: TemplateDefinition, target: PromotionTarget): void {
    this.promotion.set({ definition, target, name: definition.name, error: null });
  }

  cancelPromotion(): void {
    this.promotion.set(null);
  }

  /**
   * Copies the inner template, with the sibling inner templates it uses (keeping their names) as its own inner
   * templates, into a new map template of the section or a new user template. The container stays unchanged. A name
   * in use is refused before anything changes.
   */
  async promote(name: string): Promise<void> {
    const promotion = this.promotion();
    const container = this.container();
    if (promotion === null || container === null) {
      return;
    }
    const { definition, target } = promotion;
    const chosen = name.trim();
    const refuse = (error: string) => this.promotion.set({ ...promotion, name, error });
    if (chosen === '' || isReservedTemplateName(chosen)) {
      refuse('Choose a name that does not start with __ut_, __pt_ or __it_.');
      return;
    }
    const siblings = reachedInnerTemplates(container, definition).map(sibling => sibling.getSnakeParams());
    if (target === 'map') {
      const section = this.sectionLibrary?.library();
      if (section === undefined) {
        return;
      }
      if (section.definitions.some(d => d.name === chosen)) {
        refuse(`This section already has a template named "${chosen}". Choose another name.`);
        return;
      }
      const promoted = TemplateDefinition.create(chosen, definition.kind, definition.value);
      promoted.inner = TemplateLibrary.from(siblings, true);
      Object.assign(promoted.editorExtra, definition.graphicInfo);
      this.promotion.set(null);
      this.sectionLibrary?.added(promoted);
      return;
    }
    try {
      await this.userTemplates.ensureLoaded();
    } catch {
      refuse('Your templates could not be loaded.');
      return;
    }
    if (this.userTemplates.templates().some(template => template.name.toLowerCase() === chosen.toLowerCase())) {
      refuse(`You already have a template named "${chosen}". Choose another name.`);
      return;
    }
    try {
      await firstValueFrom(this.userTemplates.create({
        name: chosen, description: isGraphicKind(definition.kind) ? definition.description : '', template_type: definition.kind as UserTemplateType,
        template: structuredClone(definition.value), inner_templates: siblings.map(sibling => asRecord(sibling)),
        ...(isGraphicKind(definition.kind) && { parameter_info: definition.parameterInfo })
      }));
      this.promotion.set(null);
      this.toastr?.success(`"${chosen}" is now one of your templates.`);
    } catch (error) {
      const message = error instanceof HttpErrorResponse ? (error.error as { message?: string } | null)?.message : undefined;
      refuse(message ?? 'The template could not be created.');
    }
  }

  /** A template added from outside the list (a promoted inner template): shown open. */
  added(definition: TemplateDefinition): void {
    this.library().definitions.push(definition);
    this.opened.update(open => new Set([...open, definition]));
    this.edited();
  }

  /** Where the saved template of that name (defined in this section) is used; for an inner template, in its container. */
  uses(name: string): string[] {
    const container = this.container();
    if (container !== null) {
      return findInnerTemplateUses(container, name);
    }
    const place = this.section?.place() ?? { mapIndex: null, device: 'general' as const };
    return this.adventure === null ? [] : findTemplateUses(this.adventure.configuration(), name, place.mapIndex, place.device);
  }

  edited(): void {
    this.revision.update(n => n + 1);
    this.changed.emit();
  }
}
