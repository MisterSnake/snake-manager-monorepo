import type { AvisoValor, MotivoAviso } from '../engine/snake-engine';
import { NUMBER_FIELDS } from '../components/section-parameters/section-parameters.component';
import { NumericExpression } from '../models/numericExpression';
import { isEngineExpression } from '../utils';

/** A warning of the game about a numeric value, in the editor's words. */
export interface WarningLine {
    /** The field, as the editor names it. */
    field: string;
    /** The map: its name, or "the game settings". */
    place: string;
    /** The value as written, in one line. */
    written: string;
    /** The number the game used; null: it did not use the value. */
    used: number | null;
    /** Why, when the game did not simply bring the value to a limit. */
    reason: string | null;
}

const REASONS: Readonly<Record<MotivoAviso, string | null>> = {
    fuera_de_rango: null,
    no_finito: 'it is not a finite number',
    no_disponible: 'a value in it is not known when the game reads this field',
    condicion_no_admitida: 'the condition of an "If" cannot be decided when the game reads this field'
};

/** The fields the section editor does not list among `NUMBER_FIELDS`. */
const OTHER_LABELS: Readonly<Record<string, string>> = { fruit_required: 'Fruits required', simultaneous_fruits: 'Simultaneous fruit' };

const COLOR_LABELS: Readonly<Record<string, string>> = { base_color: "Map's colour", background_base_color: 'Background colour' };

/** The editor's label for the field at the end of a path (`custom_maps[1].general.game_speed`), else its last key. */
function fieldLabel(path: string): string {
    const parts = path.replace(/\[\d+\]/g, '').split('.');
    const last = parts[parts.length - 1];
    const color = COLOR_LABELS[parts[parts.length - 2] ?? ''];
    if (color !== undefined) {
        return `${color}, ${last}`;
    }
    // a nested key, such as `snake.size`, is `snake_size` in the editor
    const field = NUMBER_FIELDS.find(candidate => candidate.key === parts.slice(-2).join('_')) ?? NUMBER_FIELDS.find(candidate => candidate.key === last);
    return field?.label ?? OTHER_LABELS[last] ?? last;
}

function summary(value: unknown): string {
    if (typeof value === 'number' || typeof value === 'string' && !isEngineExpression(value)) {
        return String(value);
    }
    return isEngineExpression(value) ? NumericExpression.load(value).describe() : JSON.stringify(value);
}

/**
 * One warning in words. `mapName` is the name of the map that was tested: the engine numbers the levels, and a test
 * holds only that map.
 */
export function describeWarning(warning: AvisoValor, mapName: string): WarningLine {
    return {
        field: fieldLabel(warning.campo),
        place: warning.mapa === null ? 'the game settings' : mapName === '' ? `map ${warning.mapa}` : mapName,
        written: summary(warning.valorOriginal),
        used: warning.valorUsado,
        reason: REASONS[warning.motivo] ?? null
    };
}
