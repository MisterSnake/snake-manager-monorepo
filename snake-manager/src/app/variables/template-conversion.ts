import { SectionDevice } from '../engine/configuration-check';
import { GRAPHIC_KINDS, GraphicParameter, TemplateDefinition, isGraphicKind } from '../models/templateLibrary';
import { UserTemplate, UserTemplateType } from '../models/userTemplate';
import { JsonObject, asRecord, isRecord, str } from '../utils';
import { BroughtTemplate, FlattenRename, flattenTemplates } from './flatten-templates';

/** A local template's definition: its name and the section that defines it. */
export interface LocalTemplate {
  name: string;
  mapIndex: number | null;
  device: SectionDevice;
}

export interface ConversionPlan {
  /** The user template to create: its name, type, body and inner templates, and for a graphic its description and parameters. */
  template: {
    name: string; template_type: UserTemplateType; template: unknown; inner_templates: JsonObject[];
    description?: string; parameter_info?: GraphicParameter[];
  } | null;
  /** The local templates it uses, directly or through each other, brought along as inner templates (they stay defined). */
  brought: string[];
  /** The inner templates renamed on the way. */
  renames: FlattenRename[];
  /** The disabled user templates it refers to: they must be enabled. */
  disabled: UserTemplate[];
  /** Why nothing can be converted; null when it can. */
  error: string | null;
}

/** A converted template and the id it got. */
export interface ConvertedTemplate extends LocalTemplate {
  id: string;
}

export const CONVERTIBLE_KINDS: readonly string[] = ['fruit_item', 'fail_strategy_list', ...GRAPHIC_KINDS.map(k => k.kind)];

const DEVICES: readonly SectionDevice[] = ['general', 'desktop', 'mobile'];

interface Section {
  mapIndex: number | null;
  device: SectionDevice;
  value: JsonObject;
}

function sectionsOf(configuration: unknown): Section[] {
  const root = asRecord(configuration);
  const maps = Array.isArray(root['custom_maps']) ? root['custom_maps'] : [];
  const levels: [number | null, unknown][] = [
    [null, root['general_configurations']], ...maps.map((map: unknown, index): [number, unknown] => [index, map])
  ];
  return levels.flatMap(([mapIndex, level]) => DEVICES.flatMap(device => {
    const value = asRecord(level)[device];
    return isRecord(value) ? [{ mapIndex, device, value }] : [];
  }));
}

function definitionsOf(section: Section): unknown[] {
  const value = section.value['define_templates'];
  return value === undefined || value === null ? [] : Array.isArray(value) ? value : [value];
}

const idOf = (template: LocalTemplate) => `${template.mapIndex}|${template.device}|${template.name}`;

/** The name a `template` use refers to, or null. */
function usedName(value: unknown): string | null {
  const reference = asRecord(value)['template'];
  return str(reference) ?? str(asRecord(reference)['template_name']);
}

function walk(value: unknown, visit: (record: JsonObject) => void): void {
  if (Array.isArray(value)) {
    value.forEach(item => walk(item, visit));
  } else if (isRecord(value)) {
    visit(value);
    Object.values(value).forEach(item => walk(item, visit));
  }
}

type Located = TemplateDefinition & LocalTemplate;

/** A definition's body and its inner templates' bodies: where the templates it uses are written. */
function contentOf(definition: TemplateDefinition): unknown[] {
  return [definition.value, ...definition.inner.definitions.map(inner => inner.value)];
}

class Definitions {
  private readonly all = new Map<string, Located>();
  private readonly maps: number;

  constructor(sections: readonly Section[]) {
    for (const section of sections) {
      for (const entry of definitionsOf(section)) {
        const definition = TemplateDefinition.fromConfiguration(entry);
        if (definition.readable) {
          const found = Object.assign(definition, { mapIndex: section.mapIndex, device: section.device });
          this.all.set(idOf(found), found);
        }
      }
    }
    this.maps = Math.max(0, ...sections.map(section => (section.mapIndex ?? -1) + 1));
  }

  get(template: LocalTemplate): Located | undefined {
    return this.all.get(idOf(template));
  }

  /**
   * The definitions a use of `name` in that section can resolve to: per device and map, the map's device section, its
   * general one, then the global ones. A global section is read by every map.
   */
  resolve(name: string, mapIndex: number | null, device: SectionDevice): Located[] {
    const devices: SectionDevice[] = device === 'general' ? ['desktop', 'mobile'] : [device];
    const maps = mapIndex !== null ? [mapIndex] : this.maps === 0 ? [null] : Array.from({ length: this.maps }, (_, i) => i);
    const found = new Set<Located>();
    for (const map of maps) {
      for (const played of devices) {
        const places: [number | null, SectionDevice][] = [[map, played], [map, 'general'], [null, played], [null, 'general']];
        const first = places.map(([m, d]) => this.all.get(idOf({ name, mapIndex: m, device: d }))).find(d => d !== undefined);
        if (first !== undefined) {
          found.add(first);
        }
      }
    }
    return [...found];
  }
}

/**
 * What converting a local template takes: one user template, holding as inner templates the local templates it uses,
 * directly or through each other (of any type), with their own inner templates, named by the rule of
 * `flattenTemplates`. Those stay defined in the adventure. Nothing is changed; `error` says what blocks the conversion.
 */
export function planConversion(
  configuration: unknown, root: LocalTemplate, userName: string, library: readonly UserTemplate[]
): ConversionPlan {
  const sections = sectionsOf(configuration);
  const definitions = new Definitions(sections);
  const failed = (error: string): ConversionPlan => ({ template: null, brought: [], renames: [], disabled: [], error });

  const first = definitions.get(root);
  if (first === undefined) {
    return failed('Save the section before converting this template.');
  }
  if (first.kind === null || !CONVERTIBLE_KINDS.includes(first.kind)) {
    return failed(`"${first.name}" is not a Fruit template, a Failure Strategy List or a graphic, so it cannot be converted.`);
  }
  const name = userName.trim();
  if (name === '' || name.length > 100) {
    return failed('Give the template a name of up to 100 characters.');
  }
  if (library.some(template => template.name.toLowerCase() === name.toLowerCase())) {
    return failed(`You already have a template named "${name}".`);
  }

  // the templates it reaches, in the order they are found, and what each uses
  const uses = new Map<Located, Located[]>();
  const queue: Located[] = [first];
  let problem: string | null = null;
  for (let index = 0; index < queue.length && problem === null; index++) {
    const definition = queue[index];
    const targets: Located[] = [];
    contentOf(definition).forEach(value => walk(value, record => {
      const used = usedName(record);
      if (used === null || problem !== null) {
        return;
      }
      const found = definitions.resolve(used, definition.mapIndex, definition.device);
      if (found.length !== 1) {
        problem = found.length === 0
          ? `"${definition.name}" uses the template "${used}", which does not exist.`
          : `"${used}" is defined differently depending on the device or map, so it cannot be converted.`;
        return;
      }
      targets.push(found[0]);
      if (!queue.includes(found[0])) {
        queue.push(found[0]);
      }
    }));
    uses.set(definition, targets);
  }
  if (problem !== null) {
    return failed(problem);
  }
  const cycle = findCycle(first, uses);
  if (cycle !== null) {
    return failed(`Templates refer to each other in a cycle: ${cycle.map(d => `"${d.name}"`).join(' → ')}.`);
  }
  const brought = queue.slice(1);
  const names = new Set<string>();
  for (const definition of brought) {
    if (names.has(definition.name)) {
      return failed(`It uses two different templates named "${definition.name}", so it cannot be converted.`);
    }
    names.add(definition.name);
  }

  // every use of it must mean it or another template, not both
  for (const section of sections) {
    walk(section.value, record => {
      const used = usedName(record);
      if (used === null || problem !== null) {
        return;
      }
      const targets = definitions.resolve(used, section.mapIndex, section.device);
      if (targets.length > 1 && targets.includes(first)) {
        problem = `A use of "${used}" means a different template depending on the device or map, so it cannot be converted.`;
      }
    });
  }
  if (problem !== null) {
    return failed(problem);
  }

  const flattened = flattenTemplates(
    { template: first.value, inner_templates: first.inner.validValues() },
    brought.map((definition): BroughtTemplate => ({
      key: definition.name, name: definition.name, kind: definition.kind, info: definition.graphicInfo,
      template: definition.value, inner_templates: definition.inner.validValues()
    })),
    'template'
  );
  const referred = new Set<string>();
  walk([flattened.template, flattened.inner_templates], record => {
    const reference = record['user_template'];
    const id = str(reference) ?? str(asRecord(reference)['template_name']);
    if (id !== null) {
      referred.add(id);
    }
  });
  return {
    template: {
      name, template_type: first.kind as UserTemplateType, template: flattened.template, inner_templates: flattened.inner_templates,
      ...(isGraphicKind(first.kind) && { description: first.description, parameter_info: first.parameterInfo })
    },
    brought: brought.map(definition => definition.name),
    renames: flattened.renames,
    disabled: library.filter(template => !template.enabled && referred.has(template._id)),
    error: null
  };
}

/** A chain of uses from `start` that comes back to a template on it, or null. */
function findCycle(start: Located, uses: ReadonlyMap<Located, readonly Located[]>): Located[] | null {
  const done = new Set<Located>();
  const path: Located[] = [];
  const visit = (definition: Located): Located[] | null => {
    const at = path.indexOf(definition);
    if (at >= 0) {
      return [...path.slice(at), definition];
    }
    if (done.has(definition)) {
      return null;
    }
    path.push(definition);
    for (const target of uses.get(definition) ?? []) {
      const cycle = visit(target);
      if (cycle !== null) {
        return cycle;
      }
    }
    path.pop();
    done.add(definition);
    return null;
  };
  return visit(start);
}

/** Turns, in place, each `template` use whose name has a new reference into a `user_template` use of it. */
function rewriteUses(value: unknown, referenceFor: (name: string) => string | null): void {
  walk(value, record => {
    const used = usedName(record);
    const reference = used === null ? null : referenceFor(used);
    if (reference === null) {
      return;
    }
    const written = record['template'];
    record['user_template'] = isRecord(written) ? { ...written, template_name: reference } : reference;
    delete record['template'];
  });
}

/**
 * A copy of the configuration with every use of a converted template, in every section that sees it, pointing at its
 * user template, and the local definitions removed.
 */
export function applyConversion<T>(configuration: T, converted: readonly ConvertedTemplate[]): T {
  const copy = structuredClone(configuration);
  const sections = sectionsOf(copy);
  const definitions = new Definitions(sections);
  const ids = new Map(converted.map(template => [idOf(template), template.id]));
  for (const section of sections) {
    const remaining = definitionsOf(section).filter(entry => {
      const name = str(asRecord(entry)['template_name']);
      return name === null || !ids.has(idOf({ name, mapIndex: section.mapIndex, device: section.device }));
    });
    if (remaining.length !== definitionsOf(section).length) {
      if (remaining.length === 0) {
        delete section.value['define_templates'];
      } else {
        section.value['define_templates'] = remaining;
      }
    }
    rewriteUses(section.value, name => {
      const target = definitions.resolve(name, section.mapIndex, section.device)[0];
      return target === undefined ? null : ids.get(idOf(target)) ?? null;
    });
  }
  return copy;
}
