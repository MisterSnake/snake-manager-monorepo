import { JsonObject, asRecord, isEngineExpression, isRecord, isTemplateUse, unknownKeys } from '../utils';
import { engineVariableName } from './engineVariables';
import { NumericExpression } from './numericExpression';

/** The colours of the map a formula can start from; `cell` is the one the game generates for each wall. */
export type ColorSource = 'map' | 'background' | 'cell';

export const COLOR_SOURCES: Readonly<Record<ColorSource, { label: string; name: string }>> = {
    map: { label: "Map's colour", name: 'map_base_color' },
    background: { label: "Background's colour", name: 'map_background_base_color' },
    cell: { label: 'Colour of each wall', name: 'cell_generated_color' }
};
const SOURCES = Object.keys(COLOR_SOURCES) as ColorSource[];

export type ColorOperation = 'light' | 'darken' | 'bring_closer' | 'rotate_hue' | 'saturate' | 'accentuate' | 'offset_channels' | 'multiply_colors';

/** The number of a step, with the limits of its control. */
export interface StepAmount {
    key: string;
    label: string;
    unit: string;
    min: number;
    max: number;
    /** What a new step starts with. */
    start: number;
    /** What the game takes when it is not written; it must be written where there is none. */
    default?: number;
}

export interface StepDefinition {
    operation: ColorOperation;
    label: string;
    about: string;
    amount: StepAmount | null;
    /** It takes another colour. */
    second: boolean;
}

/** The steps, in the order they are offered. */
export const COLOR_STEPS: readonly StepDefinition[] = [
    { operation: 'light', label: 'Lighten', about: 'Closer to white. At 100 % it is white.', second: false,
        amount: { key: 'quantity', label: 'Amount', unit: '%', min: 0, max: 100, start: 20, default: 10 } },
    { operation: 'darken', label: 'Darken', about: 'Closer to black. At 100 % it is black.', second: false,
        amount: { key: 'quantity', label: 'Amount', unit: '%', min: 0, max: 100, start: 20, default: 10 } },
    { operation: 'bring_closer', label: 'Mix with another colour', about: 'At 0 % it does not change; at 100 % it is the other colour.', second: true,
        amount: { key: 'percentage', label: 'Share of the other colour', unit: '%', min: 0, max: 100, start: 50, default: 50 } },
    { operation: 'rotate_hue', label: 'Turn the hue', about: 'From red to yellow, green, blue and back. 180° is the opposite colour; greys do not change.', second: false,
        amount: { key: 'degrees', label: 'Turn', unit: '°', min: -360, max: 360, start: 30 } },
    { operation: 'saturate', label: 'Change the saturation', about: 'Above 0 the colour is purer; below 0 it is greyer.', second: false,
        amount: { key: 'quantity', label: 'Amount', unit: '%', min: -100, max: 100, start: 30 } },
    { operation: 'accentuate', label: 'Make more vivid', about: 'Its strong channels grow and its weak ones shrink, so it also gains contrast.', second: false,
        amount: { key: 'percentage', label: 'Amount', unit: '%', min: 0, max: 100, start: 50, default: 50 } },
    { operation: 'offset_channels', label: 'Add to red, green and blue', about: 'Adds the same to the three, or takes it away below 0.', second: false,
        amount: { key: 'quantity', label: 'Amount', unit: '', min: -255, max: 255, start: 30 } },
    { operation: 'multiply_colors', label: 'Multiply by a colour', about: 'As light of that colour over it: white does not change it, black makes it black.', second: true, amount: null }
];

export interface ColorStep {
    readonly operation: ColorOperation;
    /** A number or a calculation; undefined: not written, so the game takes its default. */
    readonly amount?: unknown;
    /** The other colour: fixed or a variable. */
    readonly second?: unknown;
    /** Keys kept as loaded (`cut_percentage`). */
    readonly extra: JsonObject;
}

export function stepDefinition(operation: ColorOperation): StepDefinition {
    // every operation is in the list
    return COLOR_STEPS.find(step => step.operation === operation) as StepDefinition;
}

export function newColorStep(operation: ColorOperation): ColorStep {
    const { amount, second } = stepDefinition(operation);
    return { operation, extra: {}, ...(amount !== null && { amount: amount.start }), ...(second && { second: { red: 255, green: 255, blue: 255 } }) };
}

const CHANNELS = ['red', 'green', 'blue'];

/** `{red, green, blue, alpha?}` with plain numbers. */
export function isFixedColor(value: unknown): value is JsonObject {
    return isRecord(value) && CHANNELS.some(channel => channel in value)
        && Object.entries(value).every(([key, channel]) => (CHANNELS.includes(key) || key === 'alpha') && typeof channel === 'number');
}

/** Which colour of the map a variable is; null: not one of them. */
export function colorSource(value: unknown): ColorSource | null {
    const name = engineVariableName(value);
    return SOURCES.find(source => COLOR_SOURCES[source].name === name) ?? null;
}

export function sourceReference(source: ColorSource): string {
    return `{{${COLOR_SOURCES[source].name}}}`;
}

const isBase = (value: unknown): boolean => isFixedColor(value) || colorSource(value) !== null;

const isAmount = (value: unknown): boolean => typeof value === 'number'
    || isEngineExpression(value) && !isTemplateUse(value) && NumericExpression.load(value).knownWhenRead;

/** One operation and the colour it changes; null when the editor cannot edit it. */
function readStep(value: unknown): { step: ColorStep; color: unknown } | null {
    if (!isRecord(value) || Object.keys(value).length !== 1) {
        return null;
    }
    const [name, operand] = Object.entries(value)[0];
    const definition = COLOR_STEPS.find(step => step.operation === name);
    if (definition === undefined || !isRecord(operand)) {
        return null;
    }
    const { operation, amount, second } = definition;
    const colorKey = second ? 'color1' : 'color';
    const extra = unknownKeys(operand, [colorKey, ...(second ? ['color2'] : []), ...(amount === null ? [] : [amount.key])]);
    const known = Object.entries(extra).every(([key, kept]) => operation === 'accentuate' && key === 'cut_percentage' && isAmount(kept));
    const written = amount === null ? undefined : operand[amount.key];
    if (!known || written !== undefined && !isAmount(written) || second && !isBase(operand['color2'])) {
        return null;
    }
    return { step: { operation, extra, ...(written !== undefined && { amount: written }), ...(second && { second: operand['color2'] }) }, color: operand[colorKey] };
}

const opaque = (color: unknown): unknown => {
    if (!isRecord(color) || !('alpha' in color)) {
        return color;
    }
    const { alpha, ...rest } = color;
    void alpha;
    return rest;
};

/**
 * A colour made from another one: where it starts (a fixed colour or one of the map) and the steps that change it, in
 * order. It is saved as nested operations, the last step outermost; without steps, as the start alone.
 */
export class ColorFormula {
    constructor(readonly start: unknown, readonly steps: readonly ColorStep[] = []) {}

    /** Null when the value is not a colour the editor can edit: it is kept as it is. */
    static load(value: unknown): ColorFormula | null {
        const steps: ColorStep[] = [];
        let color = value;
        while (!isBase(color)) {
            const read = readStep(color);
            if (read === null) {
                return null;
            }
            steps.unshift(read.step);
            color = read.color;
        }
        return new ColorFormula(color, steps);
    }

    /** True when it uses a colour of the map, as its start or in a step. */
    uses(source: ColorSource): boolean {
        return [this.start, ...this.steps.map(step => step.second)].some(color => colorSource(color) === source);
    }

    getSnakeParams(): unknown {
        // the operations take no transparency
        return structuredClone(this.steps.reduce((color, { operation, amount, second, extra }) => {
            const definition = stepDefinition(operation);
            return { [operation]: {
                ...(definition.second ? { color1: color, color2: opaque(second) } : { color }),
                ...(definition.amount !== null && amount !== undefined && { [definition.amount.key]: amount }), ...extra
            } };
        }, this.steps.length > 0 ? opaque(this.start) : this.start));
    }
}

/** True when the value holds the colour generated for each wall, at any depth. */
export function usesCellColor(value: unknown): boolean {
    if (typeof value === 'string') {
        return colorSource(value) === 'cell';
    }
    const children = Array.isArray(value) ? value : isRecord(value) ? Object.values(value) : [];
    return children.some(usesCellColor);
}

const OPERATION_NAMES: readonly string[] = COLOR_STEPS.map(step => step.operation);
/** The operations engine 1.10.0 added; the graphics already had the others. */
const NEW_OPERATIONS: readonly string[] = ['offset_channels', 'rotate_hue', 'saturate', 'multiply_colors'];
const holdsOperation = (value: unknown, names: readonly string[]): boolean => {
    const children = Array.isArray(value) ? value : isRecord(value) ? Object.values(value) : [];
    return isRecord(value) && names.some(name => isRecord(value[name])) || children.some(child => holdsOperation(child, names));
};
const USES = ['template', 'user_template', 'public_template', 'inner_template'];

/**
 * True when a configuration has a colour formula, which needs engine 1.10.0: the generated colour or a new operation
 * anywhere, or any operation as the value of a template's parameter.
 */
export function usesColorFormulas(value: unknown): boolean {
    return usesCellColor(value) || holdsOperation(value, NEW_OPERATIONS) || hasFormulaParameter(value);
}

function hasFormulaParameter(value: unknown): boolean {
    if (Array.isArray(value)) {
        return value.some(hasFormulaParameter);
    }
    if (!isRecord(value)) {
        return false;
    }
    return USES.some(key => holdsOperation(Object.values(asRecord(value[key])), OPERATION_NAMES))
        || 'template_parameter' in value && holdsOperation(value['default_value'], OPERATION_NAMES)
        || Object.values(value).some(hasFormulaParameter);
}
