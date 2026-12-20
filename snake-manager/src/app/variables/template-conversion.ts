import { SectionDevice } from '../engine/configuration-check';
import { TemplateDefinition } from '../models/templateLibrary';
import { UserTemplate, UserTemplateType } from '../models/userTemplate';
import { JsonObject, asRecord, isRecord, str } from '../utils';

/** A local template's definition: its name and the section that defines it. */
export interface LocalTemplate {
  name: string;
  mapIndex: number | null;
  device: SectionDevice;
}

/** A local template that becomes a user template. */
export interface ConversionItem extends LocalTemplate {
  /** The temporary key the other items refer to it by. */
  key: string;
  userName: string;
  type: UserTemplateType;
  /** Its body, with the uses of the other converted templates pointing at their keys. */
  body: unknown;
}

export interface ConversionPlan {
  /** The template asked for first, then the local templates it uses. */
  items: ConversionItem[];
  /** The disabled user templates the converted bodies refer to: they must be enabled. */
  disabled: UserTemplate[];
  /** Why nothing can be converted; null when it can. */
  error: string | null;
}

/** A converted template and the id it got. */
export interface ConvertedTemplate extends LocalTemplate {
  id: string;
}

export const CONVERTIBLE_KINDS: readonly string[] = ['fruit_item', 'fail_strategy_list'];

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

class Definitions {
  private readonly all = new Map<string, TemplateDefinition & LocalTemplate>();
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

  get(template: LocalTemplate): (TemplateDefinition & LocalTemplate) | undefined {
    return this.all.get(idOf(template));
  }

  /**
   * The definitions a use of `name` in that section can resolve to: per device and map, the map's device section, its
   * general one, then the global ones. A global section is read by every map.
   */
  resolve(name: string, mapIndex: number | null, device: SectionDevice): (TemplateDefinition & LocalTemplate)[] {
    const devices: SectionDevice[] = device === 'general' ? ['desktop', 'mobile'] : [device];
    const maps = mapIndex !== null ? [mapIndex] : this.maps === 0 ? [null] : Array.from({ length: this.maps }, (_, i) => i);
    const found = new Set<TemplateDefinition & LocalTemplate>();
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
 * What converting a local template takes: the local templates it uses come with it. Nothing is changed; `error` says
 * what blocks the conversion.
 */
export function planConversion(
  configuration: unknown, root: LocalTemplate, userName: string, library: readonly UserTemplate[]
): ConversionPlan {
  const sections = sectionsOf(configuration);
  const definitions = new Definitions(sections);
  const items: ConversionItem[] = [];
  const keys = new Map<string, string>();
  const failed = (error: string): ConversionPlan => ({ items, disabled: [], error });

  const first = definitions.get(root);
  if (first === undefined) {
    return failed('Save the section before converting this template.');
  }
  const queue = [first];
  keys.set(idOf(first), 't0');
  for (let index = 0; index < queue.length; index++) {
    const definition = queue[index];
    const name = index === 0 ? userName.trim() : definition.name;
    if (definition.kind === null || !CONVERTIBLE_KINDS.includes(definition.kind)) {
      return failed(`"${definition.name}" is not a Fruit template or a Failure Strategy List, so it cannot be converted.`);
    }
    if (name === '' || name.length > 100) {
      return failed('Give the template a name of up to 100 characters.');
    }
    const lower = name.toLowerCase();
    if (library.some(template => template.name.toLowerCase() === lower) || items.some(item => item.userName.toLowerCase() === lower)) {
      return failed(`You already have a template named "${name}".`);
    }
    items.push({
      name: definition.name, mapIndex: definition.mapIndex, device: definition.device,
      key: `t${index}`, userName: name, type: definition.kind as UserTemplateType, body: structuredClone(definition.value)
    });
    let problem: string | null = null;
    walk(definition.value, record => {
      const used = usedName(record);
      if (used === null) {
        return;
      }
      const targets = definitions.resolve(used, definition.mapIndex, definition.device);
      if (targets.length !== 1) {
        problem ??= targets.length === 0
          ? `"${definition.name}" uses the template "${used}", which does not exist.`
          : `"${used}" is defined differently depending on the device or map, so it cannot be converted.`;
      } else if (!keys.has(idOf(targets[0]))) {
        keys.set(idOf(targets[0]), `t${queue.length}`);
        queue.push(targets[0]);
      }
    });
    if (problem !== null) {
      return failed(problem);
    }
  }

  // every use must mean either a converted template or another one, not both
  for (const section of sections) {
    let problem: string | null = null;
    walk(section.value, record => {
      const used = usedName(record);
      if (used === null) {
        return;
      }
      const targets = definitions.resolve(used, section.mapIndex, section.device);
      if (targets.length > 1 && targets.some(target => keys.has(idOf(target)))) {
        problem ??= `A use of "${used}" means a different template depending on the device or map, so it cannot be converted.`;
      }
    });
    if (problem !== null) {
      return failed(problem);
    }
  }

  for (const item of items) {
    rewriteUses(item.body, name => {
      const target = definitions.resolve(name, item.mapIndex, item.device)[0];
      return target === undefined ? null : keys.get(idOf(target)) ?? null;
    });
  }
  const referred = new Set<string>();
  items.forEach(item => walk(item.body, record => {
    const reference = record['user_template'];
    const id = str(reference) ?? str(asRecord(reference)['template_name']);
    if (id !== null) {
      referred.add(id);
    }
  }));
  return { items, disabled: library.filter(template => !template.enabled && referred.has(template._id)), error: null };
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
