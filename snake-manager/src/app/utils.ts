export function clearArray(array: unknown[]){
    while(array.length > 0) {
        array.pop();
    }
}

// ---------- Reading the game JSON ----------
// The adventure configuration is open-ended: the game (Hipersnake) supports more than the editor models, so it is
// read as `unknown` and each model picks out only the keys it knows, through these guards.

/** A JSON object (not an array, not null). */
export type JsonObject = Record<string, unknown>;

export function isRecord(value: unknown): value is JsonObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * The value as an object to read keys from; anything else reads as an object with no keys. That is what reading a
 * key from a number or a string always gave (undefined), and a null no longer throws.
 */
export function asRecord(value: unknown): JsonObject {
    return isRecord(value) ? value : {};
}

/** The value if it is a number, else null. */
export function num(value: unknown): number | null {
    return typeof value === 'number' ? value : null;
}

/** The value if it is a string, else null. */
export function str(value: unknown): string | null {
    return typeof value === 'string' ? value : null;
}

/** The value if it is a boolean, else null. */
export function bool(value: unknown): boolean | null {
    return typeof value === 'boolean' ? value : null;
}

/** True when the key holds something other than undefined or null (the editor's "is this section set" test). */
export function isSet(value: unknown): boolean {
    return value !== undefined && value !== null;
}

// ---------- Keys the editor does not model ----------
// Each model keeps them in `extra` when it loads, and merges them back when it saves (see OWNED_KEYS in the models).

/** A deep copy of the record without the keys the model owns (reads or writes). Not an object: no keys. */
export function unknownKeys(record: unknown, ownedKeys: readonly string[]): JsonObject {
    const unknown = Object.entries(asRecord(record)).filter(([key]) => !ownedKeys.includes(key));
    return structuredClone(Object.fromEntries(unknown));
}

/** What a model built, plus the keys it does not model (`extra` never holds an owned key). */
export function withUnknownKeys(built: JsonObject, extra: JsonObject): JsonObject {
    return { ...built, ...structuredClone(extra) };
}

export function hasKeys(record: JsonObject): boolean {
    return Object.keys(record).length > 0;
}

// ---------- Template uses ----------
// The game replaces an object holding one of these keys before it reads the configuration, so any key may hold one.
// Where the editor does not offer templates, a model keeps the value raw in `templated` and saves it unchanged.

/** The keys that make an object a template use, in the order the editor looks for them. */
export const TEMPLATE_USE_KEYS = [
    'template', 'user_template', 'public_template', 'inner_template', 'base_template', 't_complement', 't_random_order'
] as const;
export type TemplateUseKey = typeof TEMPLATE_USE_KEYS[number];

/**
 * True when the value is an object replaced through a template: `template`, `user_template`, `public_template` or
 * `inner_template` (which the API turns into a `template` before the game reads it), `base_template`, `t_complement` or
 * `t_random_order`.
 */
export function isTemplateUse(value: unknown): value is JsonObject {
    return isRecord(value) && TEMPLATE_USE_KEYS.some(key => key in value);
}

// ---------- Engine variables and calculations ----------
// Since engine API 1.5.0 a numeric field may hold an engine variable or a calculation. The editor keeps them raw, like
// a template use.

const ENGINE_VARIABLE = /^\s*\{\{\s*\w+\s*\}\}\s*$/;

/** The operations engine 1.6.0 added to the sum, the product and the negative. */
const NEW_OPERATIONS = ['lowest', 'highest', 'clamp', 'map_range', 'round', 'floor', 'ceil', 'abs', 'mod', 'pow', 'if'];

/** True when the value is, or holds at any depth, a calculation that needs engine 1.6.0 (see `NEW_OPERATIONS`). */
export function usesNewOperations(value: unknown): boolean {
    if (isRecord(value) && isEngineExpression(value) && NEW_OPERATIONS.some(key => value[key] !== undefined)) {
        return true;
    }
    const children = Array.isArray(value) ? value : isRecord(value) ? Object.values(value) : [];
    return children.some(usesNewOperations);
}

/** True when the value is an engine variable (`"{{name}}"`) or a calculation with the shape the game accepts. */
export function isEngineExpression(value: unknown): boolean {
    if (typeof value === 'string') {
        return ENGINE_VARIABLE.test(value);
    }
    if (!isRecord(value)) {
        return false;
    }
    const has = (...keys: string[]) => (object: unknown): boolean => isRecord(object) && keys.every(key => object[key] !== undefined);
    const pair = (list: unknown): boolean => Array.isArray(list) && list.length === 2;
    const operation = (key: string, check: (operand: unknown) => boolean): boolean => value[key] !== undefined && check(value[key]);
    return operation('add', Array.isArray) || operation('multiply', Array.isArray)
        || operation('lowest', list => Array.isArray(list) && list.length >= 2) || operation('highest', list => Array.isArray(list) && list.length >= 2)
        || value['minus'] !== undefined
        || ['round', 'floor', 'ceil', 'abs'].some(key => operation(key, operand => !Array.isArray(operand)))
        || operation('clamp', has('value', 'min', 'max'))
        || operation('map_range', operand => has('value', 'from', 'to')(operand) && pair(asRecord(operand)['from']) && pair(asRecord(operand)['to']))
        || operation('mod', has('value', 'divisor')) || operation('pow', has('base', 'exponent'))
        || operation('if', has('when', 'then', 'else'));
}

/** True when the value is, or holds at any depth, an engine variable or a calculation. */
export function containsEngineExpression(value: unknown): boolean {
    if (isEngineExpression(value)) {
        return true;
    }
    const children = Array.isArray(value) ? value : isRecord(value) ? Object.values(value) : [];
    return children.some(containsEngineExpression);
}

/** True when a kept value is a variable or a calculation the author can edit (not a template use). */
export function isEditableExpression(value: unknown): boolean {
    return isEngineExpression(value) && !isTemplateUse(value);
}

/** True when a model keeps the value raw: a template use, an engine variable or a calculation. */
export function isKeptValue(value: unknown): boolean {
    return isTemplateUse(value) || isEngineExpression(value);
}

/** A deep copy of the record's entries, among `keys`, whose value is kept raw. Not an object: no keys. */
export function templatedKeys(record: unknown, keys: readonly string[], kept: (value: unknown) => boolean = isKeptValue): JsonObject {
    const templated = Object.entries(asRecord(record)).filter(([key, value]) => keys.includes(key) && kept(value));
    return structuredClone(Object.fromEntries(templated));
}

/**
 * What a model built, with its templated keys on top: a templated key is shown read-only, so the raw value is what
 * the author last chose. An editor that replaces it with a literal deletes the key from `templated` first.
 */
export function withTemplated(built: JsonObject, templated: JsonObject): JsonObject {
    return { ...built, ...structuredClone(templated) };
}

/** True when the value is, or holds at any depth, a value a model keeps raw. */
export function containsKeptValue(value: unknown): boolean {
    return containsTemplateUse(value) || containsEngineExpression(value);
}

/** True when the value is, or holds at any depth, a template use. */
export function containsTemplateUse(value: unknown): boolean {
    if (Array.isArray(value)) {
        return value.some(containsTemplateUse);
    }
    return isTemplateUse(value) || (isRecord(value) && Object.values(value).some(containsTemplateUse));
}

/** True when the value is, or holds at any depth, a reference to a user or public template (only the API can expand those). */
export function containsLibraryTemplate(value: unknown): boolean {
    if (Array.isArray(value)) {
        return value.some(containsLibraryTemplate);
    }
    return isRecord(value) && ('user_template' in value || 'public_template' in value || Object.values(value).some(containsLibraryTemplate));
}

/** True when the value is, or holds at any depth, a use of an inner template. */
export function containsInnerTemplateUse(value: unknown): boolean {
    if (Array.isArray(value)) {
        return value.some(containsInnerTemplateUse);
    }
    return isRecord(value) && ('inner_template' in value || Object.values(value).some(containsInnerTemplateUse));
}

/**
 * True when only the API can turn the value into what the game reads: it holds a library reference, an inner template
 * list or an inner template use, at any depth.
 */
export function needsExpansion(value: unknown): boolean {
    if (Array.isArray(value)) {
        return value.some(needsExpansion);
    }
    return isRecord(value) && ('user_template' in value || 'public_template' in value || 'inner_template' in value
        || 'inner_templates' in value || Object.values(value).some(needsExpansion));
}

/** A configuration stored as text may carry comments and trailing commas, which the game accepts. */
export function parseJsonWithComments(text: string): unknown {
  // Strings are matched first and kept, so their content is never treated as a comment.
  const withoutComments = text.replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (_, string: string | undefined) => string ?? '');
  return JSON.parse(withoutComments.replace(/("(?:\\.|[^"\\])*")|,(?=\s*[}\]])/g, (_, string: string | undefined) => string ?? ''));
}
