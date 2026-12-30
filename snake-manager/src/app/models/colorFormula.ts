import { JsonObject, asRecord, containsEngineExpression, containsTemplateUse, isEngineExpression, isRecord, isTemplateUse, num, unknownKeys } from '../utils';
import { engineVariableName } from './engineVariables';
import { NumericExpression } from './numericExpression';

/** The colours of the map a formula can start from; `cell` is the one the game generates for each wall. */
export type ColorSource = 'map' | 'background' | 'cell';

export const COLOR_SOURCES: Readonly<Record<ColorSource, { label: string; name: string }>> = {
    map: { label: "Map's colour", name: 'map_base_color' },
    background: { label: "Background's colour", name: 'map_background_base_color' },
    cell: { label: "Map's colour, varied per wall", name: 'cell_generated_color' }
};
const SOURCES = Object.keys(COLOR_SOURCES) as ColorSource[];

/** What the colours of each place can start from: only what the game knows when it reads them, so none depends on itself. */
export const PLACE_SOURCES = {
    base_color: [],
    background_base_color: ['map'],
    /** The styles and the game's graphics, but for the walls. */
    graphics: ['map', 'background'],
    walls: ['map', 'background', 'cell']
} as const satisfies Record<string, readonly ColorSource[]>;

export type ColorOperation = 'light' | 'darken' | 'bring_closer' | 'rotate_hue' | 'saturate' | 'accentuate' | 'offset_channels' | 'multiply_colors' | 'screen_colors';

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
    { operation: 'screen_colors', label: 'Lighten with a colour', about: 'As a light of that colour on it. It never darkens; black does not change it.', second: true,
        amount: { key: 'percentage', label: 'Strength of the light', unit: '%', min: 0, max: 100, start: 50, default: 100 } },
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
    { operation: 'multiply_colors', label: 'Multiply by a colour', about: 'As seen through a glass of that colour. It never lightens; white does not change it.', second: true, amount: null }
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

const isStep = (key: string): boolean => COLOR_STEPS.some(step => step.operation === key);

/** A colour written by its channels, each a number or a calculation: how the colours of a map can start. */
export function isChannelColor(value: unknown): value is JsonObject {
    return isRecord(value) && !containsTemplateUse(value) && !Object.keys(value).some(isStep);
}

/** The colour of channels that are all plain numbers, those left out as 0; null for any other. */
export function plainColor(value: unknown): { red: number; green: number; blue: number } | null {
    return !isChannelColor(value) || containsEngineExpression(value) ? null
        : { red: num(value['red']) ?? 0, green: num(value['green']) ?? 0, blue: num(value['blue']) ?? 0 };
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

/** The colour with only what an operation takes: its channels, at least one. */
const opaque = (color: unknown): unknown => {
    if (!isRecord(color)) {
        return color;
    }
    const channels = Object.entries(color).filter(([key]) => CHANNELS.includes(key));
    return channels.length === 0 ? { red: 0, green: 0, blue: 0 } : Object.fromEntries(channels);
};

/**
 * A colour made from another one: where it starts (a fixed colour or one of the map) and the steps that change it, in
 * order. It is saved as nested operations, the last step outermost; without steps, as the start alone.
 */
export class ColorFormula {
    constructor(readonly start: unknown, readonly steps: readonly ColorStep[] = []) {}

    /**
     * Null when the value is not a colour the editor can edit: it is kept as it is. With `calculated`, the channels of the
     * start can be calculations, as in the colours of a map.
     */
    static load(value: unknown, calculated = false): ColorFormula | null {
        const steps: ColorStep[] = [];
        let color = value;
        while (!isBase(color) && !(calculated && isChannelColor(color))) {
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

/** True when the value holds this colour of the map, at any depth. */
export function usesColorSource(value: unknown, source: ColorSource): boolean {
    if (typeof value === 'string') {
        return colorSource(value) === source;
    }
    const children = Array.isArray(value) ? value : isRecord(value) ? Object.values(value) : [];
    return children.some(child => usesColorSource(child, source));
}

/** True when the value holds the colour generated for each wall, at any depth. */
export function usesCellColor(value: unknown): boolean {
    return usesColorSource(value, 'cell');
}

/** The steps in a few words, for where they are folded: "2 steps: Darken 20 %, Turn the hue 40°". */
export function describeSteps(steps: readonly ColorStep[]): string {
    const names = steps.map(({ operation, amount }) => {
        const { label, amount: definition } = stepDefinition(operation);
        const value = amount ?? definition?.default;
        return definition === null ? label : typeof value !== 'number' ? `${label} (calculated)` : `${label} ${value}${definition.unit === '%' ? ' %' : definition.unit}`;
    });
    return `${steps.length} step${steps.length === 1 ? '' : 's'}: ${names.join(', ')}`;
}

const OPERATION_NAMES: readonly string[] = COLOR_STEPS.map(step => step.operation);
/** The operations engine 1.10.0 added; the graphics already had the others. */
const NEW_OPERATIONS: readonly string[] = ['darken', 'offset_channels', 'rotate_hue', 'saturate', 'multiply_colors', 'screen_colors'];
const holdsOperation = (value: unknown, names: readonly string[]): boolean => {
    const children = Array.isArray(value) ? value : isRecord(value) ? Object.values(value) : [];
    return isRecord(value) && names.some(name => isRecord(value[name])) || children.some(child => holdsOperation(child, names));
};
const USES = ['template', 'user_template', 'public_template', 'inner_template'];

/**
 * True when a configuration has a colour formula, which needs engine 1.10.0: the generated colour or a new operation
 * anywhere, or any operation as the value of a template's parameter, in a colour of a section, in its styles or in the
 * settings of the game's graphics.
 */
export function usesColorFormulas(value: unknown): boolean {
    return usesCellColor(value) || holdsOperation(value, NEW_OPERATIONS) || hasFormulaParameter(value) || hasFormulaSetting(value);
}

const SETTINGS = ['base_color', 'background_base_color', 'graphic_styles', 'default_graphic'];

function hasFormulaSetting(value: unknown): boolean {
    if (Array.isArray(value)) {
        return value.some(hasFormulaSetting);
    }
    if (!isRecord(value)) {
        return false;
    }
    const tints = value['bevel_composition'];
    // an older engine mixes the colour of every tint, reads no colour apart in a light, and always mixes it as `normal`
    const lights = value['light_colors'];
    return 'border_color' in value || SETTINGS.some(key => holdsOperation(value[key], OPERATION_NAMES)) || colorSource(value['background_base_color']) !== null
        || Array.isArray(lights) && lights.some(light => !isRecord(light) || 'color' in light || light['blend'] !== 'normal')
        || Array.isArray(tints) && tints.some(tint => asRecord(tint)['blend'] === 'screen') || Object.values(value).some(hasFormulaSetting);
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
