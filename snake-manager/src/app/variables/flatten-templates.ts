import { JsonObject, asRecord, isRecord, str } from '../utils';

/**
 * Turning the templates a template uses into inner templates of it. The API publishes a user template with the same
 * rule (`snake-api/templates/flatten.js`), and both test suites run `snake-api/test/fixtures/flatten-cases.json`.
 *
 * The container's own inner templates keep their names, and each template brought in keeps its name. An inner template
 * of a template brought in that clashes becomes `<its template's name>__<its name>`. A name that still clashes gets
 * the suffix " 2", " 3" and so on. Uses are rewritten as `inner_template` uses of the new names.
 */

/** A template with its inner templates, written as the API stores them. */
export interface FlattenContainer {
  template: unknown;
  inner_templates?: readonly unknown[];
}

/** A template brought in: `key` is what its uses name (its id for `user_template`, its name for `template`). */
export interface BroughtTemplate extends FlattenContainer {
  key: string;
  name: string;
  kind: string | null;
  /** The other keys of its `_editor` as an inner template: a graphic's description and parameters. */
  info?: JsonObject;
}

/** An inner template renamed: `inner` of `template` (null: the template itself) becomes `name`. */
export interface FlattenRename {
  template: string;
  inner: string | null;
  name: string;
}

export interface Flattened {
  template: unknown;
  inner_templates: JsonObject[];
  renames: FlattenRename[];
}

const INNER = 'inner_template';

function innerTemplatesOf(template: FlattenContainer): JsonObject[] {
  return (template.inner_templates ?? []).filter(isRecord);
}

function nameOf(inner: JsonObject): string {
  return str(inner['template_name']) ?? '';
}

/** The name a reference gives: a string, or `{template_name}`; null for anything else. */
function readName(reference: unknown): string | null {
  return str(reference) ?? str(asRecord(reference)['template_name']);
}

export function flattenTemplates(container: FlattenContainer, brought: readonly BroughtTemplate[], useKey: 'template' | 'user_template'): Flattened {
  const taken = new Set(innerTemplatesOf(container).map(nameOf));
  const claim = (name: string): string => {
    let candidate = name;
    for (let suffix = 2; taken.has(candidate); suffix++) {
      candidate = `${name} ${suffix}`;
    }
    taken.add(candidate);
    return candidate;
  };
  const renames: FlattenRename[] = [];
  const names = new Map<string, string>();
  for (const template of brought) {
    const name = claim(template.name);
    names.set(template.key, name);
    if (name !== template.name) {
      renames.push({ template: template.name, inner: null, name });
    }
  }
  const innerNames = new Map<string, Map<string, string>>();
  for (const template of brought) {
    const own = new Map<string, string>();
    for (const inner of innerTemplatesOf(template)) {
      const original = nameOf(inner);
      const name = claim(taken.has(original) ? `${template.name}__${original}` : original);
      own.set(original, name);
      if (name !== original) {
        renames.push({ template: template.name, inner: original, name });
      }
    }
    innerNames.set(template.key, own);
  }

  const rewriteIn = (value: unknown, own: ReadonlyMap<string, string>) => rewriteUses(value, useKey, names, own);
  const innerList = (template: FlattenContainer, own: ReadonlyMap<string, string>): JsonObject[] => innerTemplatesOf(template)
    .map(inner => ({ ...inner, template_name: own.get(nameOf(inner)) ?? nameOf(inner), template_value: rewriteIn(inner['template_value'], own) }));
  const sameNames = new Map(innerTemplatesOf(container).map(inner => [nameOf(inner), nameOf(inner)]));
  return {
    template: rewriteIn(container.template, sameNames),
    inner_templates: [
      ...innerList(container, sameNames),
      ...brought.flatMap(template => {
        const own = innerNames.get(template.key) ?? new Map<string, string>();
        const entry: JsonObject = { template_name: names.get(template.key) ?? template.name };
        if (template.kind !== null) {
          entry['_editor'] = { kind: template.kind, ...template.info };
        }
        entry['template_value'] = rewriteIn(template.template, own);
        return [entry, ...innerList(template, own)];
      })
    ],
    renames
  };
}

/**
 * A copy of the value with each use of a template brought in (`useKey`) made an inner template use of its new name,
 * and each inner template use renamed with `own`.
 */
function rewriteUses(value: unknown, useKey: string, names: ReadonlyMap<string, string>, own: ReadonlyMap<string, string>): unknown {
  if (Array.isArray(value)) {
    return value.map(item => rewriteUses(item, useKey, names, own));
  }
  if (!isRecord(value)) {
    return value;
  }
  const result: JsonObject = {};
  for (const [key, item] of Object.entries(value)) {
    const id = key === useKey || key === INNER ? readName(item) : null;
    const name = id === null ? undefined : key === INNER ? own.get(id) : names.get(id);
    if (name === undefined) {
      result[key] = rewriteUses(item, useKey, names, own);
    } else {
      result[INNER] = isRecord(item) ? { ...asRecord(rewriteUses(item, useKey, names, own)), template_name: name } : name;
    }
  }
  return result;
}
