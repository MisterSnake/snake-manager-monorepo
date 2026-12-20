/**
 * Before publishing, every `user_template` reference of a body is replaced by the referenced template's content. The
 * engine does the combining: the body is placed in a throwaway configuration with the templates it uses defined in it,
 * and resolved. What must survive that resolution is hidden from the engine first:
 * - the published body's own parameters, which it would replace with their defaults;
 * - `t_repeat` and `t_random_order`, which it would expand or order.
 * `public_template` references are not template uses for the engine and stay as they are.
 */
import type { SnakeEngine } from '../engine/engine-loader.service';
import type { UserTemplate, UserTemplateType } from '../models/userTemplate';
import { JsonObject, asRecord, isRecord, str } from '../utils';

const PREFIX = '__ut_';
const HIDDEN = '__sb_';
/** Hidden in every body. */
const ALWAYS_HIDDEN = ['t_repeat', 't_random_order'];
/** Hidden in the published body only: a used template's parameters take the use's values. */
const OWN_HIDDEN = [...ALWAYS_HIDDEN, 'template_parameter'];

function referenceId(reference: unknown): string | null {
  return str(reference) ?? str(asRecord(reference)['template_name']);
}

/** The user templates the value refers to directly, each once. */
export function userReferences(value: unknown): string[] {
  const ids = new Set<string>();
  const walk = (item: unknown): void => {
    if (Array.isArray(item)) {
      item.forEach(walk);
    } else if (isRecord(item)) {
      const id = 'user_template' in item ? referenceId(item['user_template']) : null;
      if (id !== null) {
        ids.add(id);
      }
      Object.values(item).forEach(walk);
    }
  };
  walk(value);
  return [...ids];
}

/** The bodies of the user templates the body reaches, also through other templates, by id. */
export async function loadUsedTemplates(
  body: unknown, load: (ids: readonly string[]) => Promise<readonly UserTemplate[]>
): Promise<Map<string, unknown>> {
  const used = new Map<string, unknown>();
  let pending = userReferences(body);
  while (pending.length > 0) {
    for (const template of await load(pending)) {
      used.set(template._id, template.template);
    }
    if (pending.some(id => !used.has(id))) {
      throw new Error('A template this one uses could not be found.');
    }
    pending = [...new Set([...used.values()].flatMap(userReferences))].filter(id => !used.has(id));
  }
  return used;
}

/** A copy with each key renamed by `rename`, at any depth. */
function mapKeys(value: unknown, rename: (key: string, item: unknown) => [string, unknown]): unknown {
  if (Array.isArray(value)) {
    return value.map(item => mapKeys(item, rename));
  }
  if (!isRecord(value)) {
    return value;
  }
  return Object.fromEntries(Object.entries(value).map(([key, item]) => {
    const [name, content] = rename(key, item);
    return [name, mapKeys(content, rename)];
  }));
}

/** The body as the engine reads it: references as uses of local definitions, and `hidden` keys out of its sight. */
function prepare(body: unknown, hidden: readonly string[]): unknown {
  return mapKeys(body, (key, item) => {
    if (key === 'user_template') {
      const name = PREFIX + referenceId(item);
      return ['template', isRecord(item) ? { ...item, template_name: name } : name];
    }
    return [hidden.includes(key) ? HIDDEN + key : key, item];
  });
}

const restore = (body: unknown): unknown =>
  mapKeys(body, (key, item) => [key.startsWith(HIDDEN) ? key.slice(HIDDEN.length) : key, item]);

/** Where a body of each type is placed in a map's section to be resolved, and read back. */
const PLACES: Record<UserTemplateType, { put: (body: unknown) => JsonObject; take: (section: JsonObject) => unknown }> = {
  fruit_item: {
    put: body => ({ fruit_list: [body] }),
    take: section => Array.isArray(section['fruit_list']) ? section['fruit_list'][0] : undefined
  },
  fail_strategy_list: {
    put: body => ({ default_strategy_item_fail: body }),
    take: section => section['default_strategy_item_fail']
  }
};

/** The body to publish. `used` holds every user template it reaches; with none, the engine is not needed. */
export function consolidate(
  type: UserTemplateType, body: unknown, used: ReadonlyMap<string, unknown>,
  resolve: SnakeEngine['resolverConfiguracion'] | null
): unknown {
  if (used.size === 0) {
    return structuredClone(body);
  }
  if (resolve === null) {
    throw new Error('Publishing a template that uses other templates needs the game engine.');
  }
  const definitions = [...used].map(([id, template]) =>
    ({ template_name: PREFIX + id, template_value: prepare(template, ALWAYS_HIDDEN) }));
  const resolved = resolve({
    general_configurations: { general: { define_templates: definitions } },
    custom_maps: [{ general: PLACES[type].put(prepare(body, OWN_HIDDEN)) }]
  }, { mapa: 1, dispositivo: 'desktop' });
  const result = PLACES[type].take(asRecord(resolved.custom_map?.general));
  if (result === undefined) {
    throw new Error('The game engine could not combine the templates.');
  }
  return restore(result);
}
