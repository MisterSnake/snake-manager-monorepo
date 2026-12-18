import { JsonObject, asRecord, isRecord, str } from '../utils';

export interface GlobalVariable {
  name: string;
  type: 'number' | 'boolean';
}

/** What the place a value sits in says about its type; null when it says nothing. */
type Context = GlobalVariable['type'] | null;

type Templates = Map<string, unknown[]>;

const DEVICES = ['general', 'desktop', 'mobile'];
const NUMBER_KEYS = ['compare_equal', 'verify_range', 'add', 'multiply', 'minus'];
// These keep a condition boolean; `conditions` is where one starts.
const BOOLEAN_OPERATORS = ['and', 'or', 'secuency', 'is_true', 'is_not_true'];
const NUMBER_OPERATIONS = ['add', 'subtract', 'multiply'];

/**
 * The global variables the map at `mapIndex` may read or set, sorted by name: in its own device sections, in the
 * general configuration it inherits from, and in the templates those refer to by name. Listing one the map does not
 * end up using is harmless. A variable is yes/no only when every use that tells a type says so.
 */
export function findGlobalVariables(adventure: object, mapIndex: number): GlobalVariable[] {
  const root = asRecord(adventure);
  const maps = Array.isArray(root.custom_maps) ? root.custom_maps : [];
  const mapSections = sections(maps[mapIndex]);
  const globalSections = sections(root.general_configurations);

  const mapTemplates = collectTemplates(mapSections);
  const globalTemplates = collectTemplates(globalSections);

  const types = new Map<string, Set<Context>>();
  const visited = new Set<string>();

  function scan(value: unknown, context: Context): void {
    if (Array.isArray(value)) {
      value.forEach(item => scan(item, context));
      return;
    }
    if (!isRecord(value)) {
      return;
    }
    const name = str(value.global_condition_name);
    if (name !== null) {
      const uses = types.get(name) ?? new Set<Context>();
      types.set(name, uses.add(context).add(typeSet(value.set_value)));
    }
    if (value.template !== undefined) {
      followTemplate(value.template, context);
    }
    for (const [key, child] of Object.entries(value)) {
      // definitions only count where they are referred to
      if (key !== 'define_templates') {
        scan(child, childContext(key, context));
      }
    }
  }

  function followTemplate(reference: unknown, context: Context): void {
    const name = str(reference) ?? str(asRecord(reference).template_name);
    // the context is part of the key: the same template may be used as a number and as a condition
    const key = `${context}:${name}`;
    if (name === null || visited.has(key)) {
      return;
    }
    visited.add(key);
    (mapTemplates.get(name) ?? globalTemplates.get(name) ?? []).forEach(value => scan(value, context));
  }

  [...mapSections, ...globalSections].forEach(section => scan(section, null));

  return [...types.entries()]
    .map(([name, uses]): GlobalVariable => ({ name, type: uses.has('boolean') && !uses.has('number') ? 'boolean' : 'number' }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function sections(value: unknown): JsonObject[] {
  const record = asRecord(value);
  return DEVICES.map(device => asRecord(record[device]));
}

function childContext(key: string, context: Context): Context {
  if (NUMBER_KEYS.includes(key)) {
    return 'number';
  }
  if (key === 'conditions') {
    return 'boolean';
  }
  return context === 'boolean' && !BOOLEAN_OPERATORS.includes(key) ? null : context;
}

function typeSet(setValue: unknown): Context {
  if (typeof setValue === 'boolean') {
    return 'boolean';
  }
  const isOperation = NUMBER_OPERATIONS.some(operation => asRecord(setValue)[operation] !== undefined);
  return typeof setValue === 'number' || isOperation ? 'number' : null;
}

/** Every `define_templates` entry under the sections, by name (the same name may be defined per device). */
function collectTemplates(value: unknown, templates: Templates = new Map()): Templates {
  if (Array.isArray(value)) {
    value.forEach(item => collectTemplates(item, templates));
  } else if (isRecord(value)) {
    for (const definition of [value.define_templates].flat()) {
      const { template_name, template_value } = asRecord(definition);
      const name = str(template_name);
      if (name !== null && template_value !== undefined) {
        templates.set(name, [...(templates.get(name) ?? []), template_value]);
      }
    }
    Object.values(value).forEach(child => collectTemplates(child, templates));
  }
  return templates;
}
