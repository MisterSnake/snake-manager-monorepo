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

/** A configuration stored as text may carry comments and trailing commas, which the game accepts. */
export function parseJsonWithComments(text: string): unknown {
  // Strings are matched first and kept, so their content is never treated as a comment.
  const withoutComments = text.replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (_, string: string | undefined) => string ?? '');
  return JSON.parse(withoutComments.replace(/("(?:\\.|[^"\\])*")|,(?=\s*[}\]])/g, (_, string: string | undefined) => string ?? ''));
}
