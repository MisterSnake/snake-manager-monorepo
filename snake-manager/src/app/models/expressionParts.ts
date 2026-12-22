import { JsonObject, asRecord, isTemplateUse, withUnknownKeys } from '../utils';
import { SCOPE_KEYS, VARIABLE_SCOPES, VariableScope } from './action';

// What condition nodes and numeric expression nodes share.

export const SCOPE_WORDS: Readonly<Record<VariableScope, string>> = { global: 'game', map: 'map', life: 'life' };

export function scopeKeyCount(value: JsonObject): number {
    return VARIABLE_SCOPES.filter(({ scope }) => value[SCOPE_KEYS[scope]] !== undefined).length;
}

export function variableParams(scope: VariableScope, name: string, extra: JsonObject): JsonObject {
    return withUnknownKeys({ [SCOPE_KEYS[scope]]: name }, extra);
}

export function rawSummary(raw: unknown): string {
    return isTemplateUse(raw) ? `template "${String(asRecord(raw).template)}"` : 'a custom value';
}
