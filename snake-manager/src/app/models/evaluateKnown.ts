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
    return result === null ? null : Math.round(result);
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
    const { add, multiply, minus } = asRecord(value);
    if (minus !== undefined) {
        const term = evaluate(minus, known);
        return term === null ? null : -term;
    }
    const terms = Array.isArray(add) ? add : Array.isArray(multiply) ? multiply : null;
    if (terms === null) {
        return null;
    }
    let total = Array.isArray(add) ? 0 : 1;
    for (const item of terms) {
        const term = evaluate(item, known);
        if (term === null) {
            return null;
        }
        total = Array.isArray(add) ? total + term : total * term;
    }
    return total;
}
