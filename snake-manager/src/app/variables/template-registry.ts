import { SectionDevice } from '../engine/configuration-check';
import { KnownPublicTemplate, PublicTemplate, publicTemplateLabel } from '../models/publicTemplate';
import { GraphicParameter, TemplateDefinition, TemplateParameter, extractParameters } from '../models/templateLibrary';
import { TemplateSource } from '../models/templateUse';
import { UserTemplate } from '../models/userTemplate';
import { asRecord } from '../utils';

/** A template's body, its inner templates and, for a graphic, how to show its parameters: what drawing one takes. */
export interface TemplateContent {
  body: unknown;
  inner: readonly unknown[];
  info: readonly GraphicParameter[];
}

/** A template defined in one section of the adventure, as last saved. */
export interface TemplateEntry {
  name: string;
  kind: string | null;
  /** The map whose section defines it; null for a global section. */
  mapIndex: number | null;
  device: SectionDevice;
  parameters: TemplateParameter[];
  content: TemplateContent;
}

/** A template that can be used from one place: its name, type and parameters, and whether devices define it apart. */
export interface TemplateOption {
  name: string;
  kind: string | null;
  parameters: TemplateParameter[];
  /** Defined with the same name in more than one section seen from the place (per device, for example). */
  perDevice: boolean;
  /** A template of the user's library or a public one (`name` is then its id), or an inner template of the container being edited. */
  source?: TemplateSource;
  /** How the editor shows it, when that is not its `name`. */
  label?: string;
  /** A disabled library template, offered only where the section already uses it. */
  disabled?: boolean;
  /** Missing for a public template, whose body is only known to the API. */
  content?: TemplateContent;
}

/** What identifies an option in a list of local and library templates. */
export function optionKey(option: { name: string; source?: TemplateSource }): string {
  return option.source === undefined ? option.name : `${option.source}:${option.name}`;
}

export function publicOption(template: PublicTemplate): TemplateOption {
  return {
    name: template._id,
    label: `${publicTemplateLabel(template)} by ${template.creator_name}`,
    source: 'public',
    disabled: template.state === 'disabled',
    kind: template.template_type,
    parameters: template.parameters.map(parameter =>
      ({ path: [], name: parameter.name, hasDefault: 'default_value' in parameter, extra: {} })),
    perDevice: false
  };
}

/**
 * The public templates a section offers without searching: those it already uses and those just picked. A disabled one
 * only where it is used, a removed one never.
 */
export function publicTemplateOptions(
  known: ReadonlyMap<string, KnownPublicTemplate>, used: ReadonlySet<string>, picked: readonly string[]
): TemplateOption[] {
  return [...new Set([...used, ...picked])].flatMap(id => {
    const template = known.get(id);
    return template === undefined || template.state === 'removed' || (template.state === 'disabled' && !used.has(id))
      ? [] : [publicOption(template)];
  });
}

/** The library templates offered in a section: the enabled ones, and the disabled ones it already uses. */
export function userTemplateOptions(templates: readonly UserTemplate[], used: ReadonlySet<string>): TemplateOption[] {
  return templates
    .filter(template => template.enabled || used.has(template._id))
    .map(template => ({
      name: template._id,
      label: template.name,
      source: 'user' as const,
      disabled: !template.enabled,
      kind: template.template_type,
      parameters: extractParameters(template.template).parameters,
      perDevice: false,
      content: { body: template.template, inner: template.inner_templates ?? [], info: template.parameter_info ?? [] }
    }));
}

const DEVICES: readonly SectionDevice[] = ['general', 'desktop', 'mobile'];

/** Every readable `define_templates` entry of the configuration, with the section that defines it. */
export function collectTemplateEntries(configuration: unknown): TemplateEntry[] {
  const root = asRecord(configuration);
  const sections: { mapIndex: number | null; device: SectionDevice; value: unknown }[] = [
    ...DEVICES.map(device => ({ mapIndex: null, device, value: asRecord(root['general_configurations'])[device] })),
    ...(Array.isArray(root['custom_maps']) ? root['custom_maps'] : []).flatMap((map: unknown, mapIndex: number) =>
      DEVICES.map(device => ({ mapIndex, device, value: asRecord(map)[device] })))
  ];
  return sections.flatMap(({ mapIndex, device, value }) => {
    const definitions = asRecord(value)['define_templates'];
    if (definitions === undefined || definitions === null) {
      return [];
    }
    return (Array.isArray(definitions) ? definitions : [definitions])
      .map(entry => TemplateDefinition.fromConfiguration(entry))
      .filter(definition => definition.readable)
      .map(definition => ({
        name: definition.name, kind: definition.kind, mapIndex, device, parameters: definition.parameters,
        content: { body: definition.value, inner: definition.inner.validValues(), info: definition.parameterInfo }
      }));
  });
}

/**
 * The templates a value in section (`mapIndex`, `device`) can use, as the game finds them: the map's own sections, then
 * the global ones; a device section sees only its device, a general section both (the game plays on one of them).
 * Ordered by the game's precedence (map device, map general, global device, global general) and merged by name.
 */
export function visibleTemplates(entries: readonly TemplateEntry[], mapIndex: number | null, device: SectionDevice): TemplateOption[] {
  const rank = (entry: TemplateEntry) => (entry.mapIndex === null ? 2 : 0) + (entry.device === 'general' ? 1 : 0);
  const visible = entries
    .filter(entry => entry.mapIndex === null || entry.mapIndex === mapIndex)
    .filter(entry => entry.device === 'general' || device === 'general' || entry.device === device)
    .sort((a, b) => rank(a) - rank(b));
  const options = new Map<string, TemplateOption>();
  for (const entry of visible) {
    const known = options.get(entry.name);
    if (known === undefined) {
      options.set(entry.name, { name: entry.name, kind: entry.kind, parameters: entry.parameters, perDevice: false, content: entry.content });
    } else {
      known.perDevice = true;
      known.kind ??= entry.kind;
    }
  }
  return [...options.values()];
}

/** A template's defining section, and a rename to apply to its uses. */
export interface TemplateRename {
  from: string;
  to: string;
  mapIndex: number | null;
  device: SectionDevice;
}

type SectionVisitor = (section: unknown, path: string) => void;

/** Calls `visit` for each section whose values can use a template defined in section (`mapIndex`, `device`). */
function forEachSectionSeeing(configuration: unknown, mapIndex: number | null, device: SectionDevice, visit: SectionVisitor): void {
  const root = asRecord(configuration);
  const sees = (sectionDevice: SectionDevice) => device === 'general' || sectionDevice === 'general' || sectionDevice === device;
  if (mapIndex === null) {
    for (const sectionDevice of DEVICES.filter(sees)) {
      visit(asRecord(root['general_configurations'])[sectionDevice], `general_configurations.${sectionDevice}`);
    }
  }
  const maps = Array.isArray(root['custom_maps']) ? root['custom_maps'] : [];
  maps.forEach((map: unknown, index: number) => {
    if (mapIndex === null || mapIndex === index) {
      for (const sectionDevice of DEVICES.filter(sees)) {
        visit(asRecord(map)[sectionDevice], `custom_maps[${index}].${sectionDevice}`);
      }
    }
  });
}

/** True when the object uses the template `name` (`template: name` or `template: {template_name: name}`). */
function usesTemplate(value: unknown, name: string): boolean {
  const record = asRecord(value);
  const reference = record['template'];
  return reference === name || asRecord(reference)['template_name'] === name;
}

function walk(value: unknown, path: string, visit: (record: Record<string, unknown>, path: string) => void): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => walk(item, `${path}[${index}]`, visit));
  } else if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    visit(record, path);
    for (const [key, child] of Object.entries(record)) {
      walk(child, `${path}.${key}`, visit);
    }
  }
}

/** Where the template defined in that section is used (paths such as `custom_maps[0].general.fruit_list[2]`). */
export function findTemplateUses(configuration: unknown, name: string, mapIndex: number | null, device: SectionDevice): string[] {
  const uses: string[] = [];
  forEachSectionSeeing(configuration, mapIndex, device, (section, sectionPath) =>
    walk(section, sectionPath, (record, path) => { if (usesTemplate(record, name)) { uses.push(path); } }));
  return uses;
}

/** A copy of the configuration with the uses of each renamed template following the new name. */
export function applyTemplateRenames<T>(configuration: T, renames: readonly TemplateRename[]): T {
  const copy = structuredClone(configuration);
  for (const rename of renames) {
    forEachSectionSeeing(copy, rename.mapIndex, rename.device, (section, sectionPath) => walk(section, sectionPath, record => {
      if (record['template'] === rename.from) {
        record['template'] = rename.to;
      } else if (usesTemplate(record, rename.from)) {
        (record['template'] as Record<string, unknown>)['template_name'] = rename.to;
      }
    }));
  }
  return copy;
}

/** How a use of a template that is not among the options offered is named. */
export function missingTemplateLabel(
  use: { name: string | null; source: TemplateSource | null }, library: readonly UserTemplate[], known: ReadonlyMap<string, KnownPublicTemplate>
): string {
  if (use.source === null || use.source === 'inner') {
    return `${use.name} (not found here)`;
  }
  if (use.source === 'public') {
    const template = known.get(use.name ?? '');
    return template === undefined ? 'Missing template'
      : `${publicTemplateLabel(template)} (${template.state === 'removed' ? 'removed' : 'not offered here'})`;
  }
  const template = library.find(entry => entry._id === use.name);
  return template === undefined ? 'Missing template' : `${template.name} (not offered here)`;
}
