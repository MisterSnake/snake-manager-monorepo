import { asRecord, isRecord } from '../utils';
import { engineVariableName } from './engineVariables';

/** The values the editor knows before the game runs. */
export interface KnownValues {
    /** The map's level (1 for the first map); null outside a map. */
    level: number | null;
    width: number;
    height: number;
}

/**
 * A number, engine variable or calculation as a rounded number, or null when it needs any other value. It only places
 * items on the board; templates and every other value are resolved by the engine.
 */
export function evaluateKnown(value: unknown, known: KnownValues): number | null {
    const result = evaluate(value, known);
    return result === null || !Number.isFinite(result) ? null : Math.round(result);
}

function evaluate(value: unknown, known: KnownValues): number | null {
    if (typeof value === 'number') {
        return value;
    }
    switch (engineVariableName(value)) {
        case 'map_current_level': return known.level;
        case 'map_x_dimension': return known.width;
        case 'map_y_dimension': return known.height;
    }
    if (!isRecord(value) || Object.keys(value).length !== 1) {
        return null;
    }
    const [operation] = Object.keys(value);
    const operand = asRecord(value)[operation];
    const list = (items: unknown): number[] | null => {
        if (!Array.isArray(items)) {
            return null;
        }
        const numbers = items.map(item => evaluate(item, known));
        return numbers.every(item => item !== null) ? numbers : null;
    };
    const fields = (...keys: string[]): number[] | null => {
        const object = asRecord(operand);
        return isRecord(operand) ? list(keys.map(key => object[key])) : null;
    };
    switch (operation) {
        case 'add': { const terms = list(operand); return terms === null ? null : terms.reduce((total, term) => total + term, 0); }
        case 'multiply': { const terms = list(operand); return terms === null ? null : terms.reduce((total, term) => total * term, 1); }
        case 'lowest': { const terms = list(operand); return terms === null ? null : Math.min(...terms); }
        case 'highest': { const terms = list(operand); return terms === null ? null : Math.max(...terms); }
        case 'minus': case 'abs': case 'round': case 'floor': case 'ceil': {
            const term = evaluate(operand, known);
            if (term === null) {
                return null;
            }
            return operation === 'minus' ? -term : operation === 'abs' ? Math.abs(term) : Math[operation](term);
        }
        case 'clamp': {
            const terms = fields('value', 'min', 'max');
            return terms === null ? null : Math.min(Math.max(terms[0], Math.min(terms[1], terms[2])), Math.max(terms[1], terms[2]));
        }
        case 'map_range': {
            const object = asRecord(operand);
            const terms = isRecord(operand) && Array.isArray(object['from']) && Array.isArray(object['to'])
                && object['from'].length === 2 && object['to'].length === 2 ? list([object['value'], ...object['from'], ...object['to']]) : null;
            if (terms === null) {
                return null;
            }
            const [v, a, b, c, d] = terms;
            return a === b ? c : c + Math.min(Math.max((v - a) / (b - a), 0), 1) * (d - c);
        }
        case 'mod': {
            const terms = fields('value', 'divisor');
            if (terms === null || terms[1] === 0) {
                return null;
            }
            const rest = terms[0] % terms[1];
            return rest !== 0 && (rest < 0) !== (terms[1] < 0) ? rest + terms[1] : rest;
        }
        case 'pow': {
            const terms = fields('base', 'exponent');
            return terms === null ? null : terms[0] ** terms[1];
        }
        default: return null;
    }
}
