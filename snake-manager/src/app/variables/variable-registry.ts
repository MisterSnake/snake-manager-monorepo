import { VariableScope, variableReference } from '../models/action';
import { JsonObject, asRecord, isEngineExpression, isRecord, str } from '../utils';

/** The type a variable holds: yes/no or a number. */
export type VariableType = 'boolean' | 'number';

/** One place that reads or sets a variable. */
export interface VariableUse {
  /** The map (index in `custom_maps`) whose play reaches this use; null for the general configuration on its own. */
  map: number | null;
  /** Where in the configuration, for example `custom_maps[0].general.fruit_list[1].on_eat.set_conditions[0]`. */
  path: string;
  access: 'read' | 'set';
  /** The type this use gives the variable; null when it does not tell. */
  type: VariableType | null;
}

/** A variable of the adventure, by scope and name. */
export interface Variable {
  scope: VariableScope;
  name: string;
  /** The type of its first use that tells one. */
  type: VariableType | null;
  /** True when some uses hold yes/no and others a number. */
  conflict: boolean;
  uses: readonly VariableUse[];
}

/** What the place a value sits in says about its type; null when it says nothing. */
type Context = VariableType | null;

const DEVICES = ['general', 'desktop', 'mobile'];
const NUMBER_KEYS = ['compare_equal', 'verify_range', 'add', 'multiply', 'minus', 'add_to_value', 'subtract_from_value', 'multiply_value_by'];
// These keep a condition boolean; `conditions` is where one starts.
const BOOLEAN_OPERATORS = ['and', 'or', 'secuency', 'is_not_true'];
// `add`, `subtract` and `multiply` are the previous names; `add` and `multiply` with a list, and `minus`, are calculations.
const NUMBER_OPERATIONS = ['add', 'subtract', 'multiply', 'minus', 'add_to_value', 'subtract_from_value', 'multiply_value_by'];

/**
 * Every variable the adventure reads or sets, found in its configuration (as the editor saves it, so raw values kept
 * for templates count too). Template definitions only count where they are used: each map is scanned with the
 * general configuration, following its templates (the map's before the general ones).
 */
export class VariableRegistry {
  constructor(readonly variables: readonly Variable[]) {}

  /** The variables the map at `mapIndex` reaches: in its sections, in the general configuration and in their templates. */
  forMap(mapIndex: number): Variable[] {
    return this.variables.flatMap(variable => {
      const uses = variable.uses.filter(use => use.map === mapIndex);
      return uses.length === 0 ? [] : [summarize(variable.scope, variable.name, uses)];
    });
  }

  /**
   * The names to suggest: every game and life variable, and the map variables of the map at `mapIndex` (all of
   * them without a map).
   */
  suggestions(mapIndex: number | null = null): Variable[] {
    return this.variables.filter(variable => variable.scope !== 'map' || mapIndex === null
      || variable.uses.some(use => use.map === mapIndex || use.map === null));
  }

  find(scope: VariableScope, name: string): Variable | null {
    return this.variables.find(variable => variable.scope === scope && variable.name === name) ?? null;
  }
}

/** Builds the registry from an adventure's configuration (`GlobalAdventure.getSnakeParams()`). */
export function buildVariableRegistry(adventure: unknown): VariableRegistry {
  const root = asRecord(adventure);
  const maps = Array.isArray(root.custom_maps) ? root.custom_maps : [];
  const general = sections(root.general_configurations, 'general_configurations');
  const generalTemplates = collectTemplates(general.map(([, section]) => section));
  const found = new Map<string, { scope: VariableScope; name: string; uses: VariableUse[] }>();

  const record: Recorder = (scope, name, use) => {
    const key = `${scope}:${name}`;
    const entry = found.get(key) ?? { scope, name, uses: [] };
    if (!entry.uses.some(known => known.map === use.map && known.path === use.path)) {
      entry.uses.push(use);
    }
    found.set(key, entry);
  };

  // the general configuration on its own, for places with no map (and adventures without maps)
  scanSections(general, null, generalTemplates, generalTemplates, record);
  maps.forEach((map, index) => {
    const own = sections(map, `custom_maps[${index}]`);
    const mapTemplates = collectTemplates(own.map(([, section]) => section));
    scanSections([...own, ...general], index, mapTemplates, generalTemplates, record);
  });

  const variables = [...found.values()].map(entry => summarize(entry.scope, entry.name, entry.uses));
  return new VariableRegistry(variables.sort((a, b) => a.name.localeCompare(b.name) || a.scope.localeCompare(b.scope)));
}

function summarize(scope: VariableScope, name: string, uses: readonly VariableUse[]): Variable {
  const types = new Set(uses.map(use => use.type).filter(type => type !== null));
  return { scope, name, type: uses.find(use => use.type !== null)?.type ?? null, conflict: types.size > 1, uses };
}

type Templates = Map<string, unknown[]>;
type Recorder = (scope: VariableScope, name: string, use: VariableUse) => void;

function scanSections(
  list: readonly [string, JsonObject][], map: number | null, mapTemplates: Templates, generalTemplates: Templates, record: Recorder
): void {
  const visited = new Set<string>();

  function scan(value: unknown, context: Context, path: string): void {
    if (Array.isArray(value)) {
      value.forEach((item, index) => scan(item, context, `${path}[${index}]`));
      return;
    }
    if (!isRecord(value)) {
      return;
    }
    const reference = variableReference(value);
    if (reference !== null) {
      const sets = value.set_value !== undefined;
      record(reference.scope, reference.name, { map, path, access: sets ? 'set' : 'read', type: sets ? typeSet(value.set_value) ?? context : context });
    }
    if (value.template !== undefined) {
      followTemplate(value.template, context, path);
    }
    for (const [key, child] of Object.entries(value)) {
      // definitions only count where they are used
      if (key !== 'define_templates') {
        scan(child, childContext(key, context), `${path}.${key}`);
      }
    }
  }

  function followTemplate(reference: unknown, context: Context, path: string): void {
    const name = str(reference) ?? str(asRecord(reference).template_name);
    // the context is part of the key: the same template may be used as a number and as a condition
    const key = `${context}:${name}`;
    if (name === null || visited.has(key)) {
      return;
    }
    visited.add(key);
    (mapTemplates.get(name) ?? generalTemplates.get(name) ?? []).forEach(value => scan(value, context, `${path}<template ${name}>`));
  }

  list.forEach(([path, section]) => scan(section, null, path));
}

/** The device sections of a map or of the general configuration, with their paths. */
function sections(value: unknown, path: string): [string, JsonObject][] {
  const record = asRecord(value);
  return DEVICES.map(device => [`${path}.${device}`, asRecord(record[device])]);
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
  return typeof setValue === 'number' || isOperation || isEngineExpression(setValue) ? 'number' : null;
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
