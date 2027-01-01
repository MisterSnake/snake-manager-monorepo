import { ColorFormula, isFixedColor } from './colorFormula';
import { JsonObject, asRecord, containsTemplateUse, hasKeys, isRecord, isSet, isTemplateUse, num, unknownKeys } from '../utils';

/** What a style is for, by its JSON key in `appearance.graphic_styles`. */
export type StyleGroupKey = 'spheres' | 'beveled_blocks' | 'walls';
export type StyleNumberKey = 'softness' | 'degradation_direction' | 'beveled_proportion' | 'size' | 'transparency';
export type StyleListKey = 'light_colors' | 'bevel_composition';
export type StyleKey = StyleNumberKey | StyleListKey | 'color' | 'border_color';

interface StyleSettingBase {
    label: string;
    /** What it does, under its name. */
    about: string;
    /** The heading it goes under, in a place with many settings. */
    group?: string;
}
/** A number with its limits, those of the engine's schema (a spec compares them). */
export interface NumberSetting<Key extends string = string> extends StyleSettingBase {
    key: Key;
    min: number;
    max: number;
    unit: '%' | '°' | 'cells' | 'turns' | '';
    /** What its slider moves by; left out: 1. */
    step?: number;
    /** The value it starts with when it is turned on. */
    start: number;
    /** True to mark `start` under the slider, as the game's own value. */
    mark?: boolean;
}
/** A colour. The value the game uses is in the engine's schema, or is the map's. */
export interface ColorSetting<Key extends string = 'color' | 'border_color' | 'eyes_color' | 'pupils_color' | 'leaves_color' | 'stem_color'> extends StyleSettingBase {
    key: Key;
    color: true;
}
export type StyleNumberSetting = NumberSetting<StyleNumberKey>;
export interface StyleListSetting extends StyleSettingBase {
    key: StyleListKey;
    start: readonly unknown[];
}
/** One of a few values. */
export interface ChoiceSetting extends StyleSettingBase {
    key: 'movement';
    options: readonly { key: string; label: string }[];
    start: string;
}
/** A list of colours, taken in turn. */
export interface ColorListSetting extends StyleSettingBase {
    key: 'colors';
    start: readonly unknown[];
}
export type StyleSetting = StyleNumberSetting | StyleListSetting | ColorSetting<'color' | 'border_color'>;

export function isColorSetting<Setting extends { key: string }>(setting: Setting): setting is Extract<Setting, ColorSetting> {
    return 'color' in setting;
}

export function isNumberSetting<Setting extends { key: string }>(setting: Setting): setting is Extract<Setting, NumberSetting> {
    return 'min' in setting;
}

export function isChoiceSetting<Setting extends { key: string }>(setting: Setting): setting is Extract<Setting, ChoiceSetting> {
    return 'options' in setting;
}

export function isColorListSetting<Setting extends { key: string }>(setting: Setting): setting is Extract<Setting, ColorListSetting> {
    return setting.key === 'colors';
}

/** True for a colour of the styles the editor edits: a fixed one, one of the map or a formula. They take no transparency. */
export function isEditableColor(value: unknown): boolean {
    return ColorFormula.load(value) !== null && !(isRecord(value) && 'alpha' in value);
}

/** True for a value the editor can edit: a plain number, one of the values to choose from, a list, or a colour or a formula of colours. Any other is kept, and saved unchanged. */
export function isReadableStyle(setting: NumberSetting | StyleListSetting | ColorSetting | ChoiceSetting | ColorListSetting, value: unknown): boolean {
    if (isColorSetting(setting)) {
        return isEditableColor(value);
    }
    if (isChoiceSetting(setting)) {
        return setting.options.some(({ key }) => key === value);
    }
    return isNumberSetting(setting) ? num(value) !== null : Array.isArray(value);
}

/** The most entries the editor adds to a list; a longer loaded one is kept. */
export const MAX_LIGHTS = 10;
export const MAX_TINTS = 20;
/** The colours of the stars of a crash with a wall, as the engine's schema limits them (a spec compares them). */
export const MIN_STAR_COLORS = 1;
export const MAX_STAR_COLORS = 12;

/** The game's own sides of a block. */
export const USUAL_TINTS: readonly unknown[] = [
    { direction: 'left', lighten: 10 }, { direction: 'up', lighten: 20 }, { direction: 'right', lighten: -20 }, { direction: 'down', lighten: -30 }
];

export const PROPORTION: StyleNumberSetting = {
    key: 'beveled_proportion', label: 'Bevel proportion', about: 'How wide the slanted sides are. At 50 they meet in the center.', min: 0, max: 50, unit: '%', start: 25
};
export const TINTS: StyleListSetting = {
    key: 'bevel_composition', label: 'Tint of the sides', about: 'Lightens, darkens or colors each slanted side.', start: USUAL_TINTS
};

/** What a tint does: an amount, a colour the side moves toward, or a colour that only lightens it (`blend: 'screen'`). */
export const TINT_KINDS = [
    { key: 'lighten', label: 'Lighten or darken' }, { key: 'mix', label: 'Mix with a color' }, { key: 'screen', label: 'Lighten with a color' }
] as const;
export type TintKind = typeof TINT_KINDS[number]['key'];

/** How a light is mixed (`blend`), in the order offered; without the key it is `screen`. */
export const LIGHT_BLENDS = [{ key: 'screen', label: 'Only lightens' }, { key: 'normal', label: 'Blends' }] as const;
export type LightBlend = typeof LIGHT_BLENDS[number]['key'];

/** The light a list gets when one is added. */
export const NEW_LIGHT: Readonly<JsonObject> = { red: 255, green: 255, blue: 255, intensity: 60 };

export const LIGHTS: StyleListSetting = {
    key: 'light_colors', label: 'Light colors', about: 'The lights a ball fades through, from its edge to its brightest point.',
    start: [NEW_LIGHT]
};
export const SOFTNESS: StyleNumberSetting = {
    key: 'softness', label: 'Softness', about: 'How fine the fade is. Without it, the game uses 40 on a computer and 20 on mobile.', min: 1, max: 100, unit: '', start: 40, mark: true
};
export const WALL_SIZE: StyleNumberSetting = {
    key: 'size', label: 'Size', about: 'Smaller walls leave a gap between them.', min: 0, max: 100, unit: '%', start: 100
};
export const TRANSPARENCY: StyleNumberSetting = {
    key: 'transparency', label: 'Transparency', about: 'From 0, solid, to 100, invisible.', min: 0, max: 100, unit: '%', start: 0
};

export const OUTLINE: ColorSetting<'border_color'> = { key: 'border_color', label: 'Outline color', about: 'The line around each wall.', color: true };
/** The outline the game draws without a colour for it (a spec compares it with the schema). */
export const USUAL_OUTLINE = { red: 0, green: 0, blue: 0 };

/** The settings of each style, in the order shown. */
export const STYLE_GROUPS: readonly { key: StyleGroupKey; label: string; about: string; settings: readonly StyleSetting[] }[] = [
    {
        key: 'spheres', label: 'Spheres', about: "Every ball the game draws: the snake, the items, the enemies and those of your graphics.", settings: [
            LIGHTS,
            SOFTNESS,
            { key: 'degradation_direction', label: 'Direction of the light', about: 'The arrow points to the brightest side.', min: 0, max: 360, unit: '°', start: 225 }
        ]
    },
    { key: 'beveled_blocks', label: 'Beveled blocks', about: "The blocks with slanted sides of your graphics, and the game's own walls.", settings: [PROPORTION, TINTS] },
    {
        key: 'walls', label: 'Walls', about: "Every wall the game draws itself; a wall zone can have its own settings.", settings: [
            { key: 'color', label: 'Color', about: 'Only of the walls: the color of the map stays as it is.', color: true },
            OUTLINE,
            PROPORTION,
            WALL_SIZE,
            TRANSPARENCY,
            TINTS
        ]
    }
];
/** Those of more than one element. The walls' own are edited in the place of the walls. */
export const SHARED_STYLE_GROUPS = STYLE_GROUPS.filter(({ key }) => key !== 'walls');
const GROUP_KEYS = STYLE_GROUPS.map(({ key }) => key);

const isChannel = (value: unknown) => value === undefined || num(value) !== null;

const CHANNELS = ['red', 'green', 'blue'];

/** True for a light the editor edits: the channels of a colour, or a colour or formula in `color`, with or without an intensity and a way of mixing. */
export function isEditableLight(value: unknown): value is JsonObject {
    return isRecord(value) && !isTemplateUse(value) && isChannel(value['intensity']) && (value['blend'] === undefined || LIGHT_BLENDS.some(({ key }) => key === value['blend']))
        && ('color' in value ? isEditableColor(value['color']) && !CHANNELS.some(key => key in value) : CHANNELS.every(key => isChannel(value[key])));
}

/** The colour of a light, wherever it has it. */
export function lightColor(light: JsonObject): unknown {
    return 'color' in light ? light['color'] : { red: 0, green: 0, blue: 0, ...Object.fromEntries(CHANNELS.filter(key => key in light).map(key => [key, light[key]])) };
}

/** The light with another colour: a fixed one goes in its channels, unless the light already had it apart, and any other in `color`. */
export function withLightColor(light: JsonObject, color: unknown): JsonObject {
    return 'color' in light ? { ...light, color } : isFixedColor(color) ? { ...light, ...color } : { color, ...unknownKeys(light, CHANNELS) };
}

export function lightBlend(light: JsonObject): LightBlend {
    return light['blend'] === 'normal' ? 'normal' : 'screen';
}

/** The light mixed in another way: the usual one is saved without the key. */
export function withLightBlend(light: JsonObject, blend: string): JsonObject {
    const rest = unknownKeys(light, ['blend']);
    return blend === 'normal' ? { ...rest, blend } : rest;
}

/** True for a tint the editor edits: a side, and an amount or a colour (fixed, of the map or a formula) with its intensity and a way of mixing. */
export function isEditableTint(value: unknown): value is JsonObject {
    return isRecord(value) && !isTemplateUse(value) && ['left', 'up', 'right', 'down'].includes(value['direction'] as string)
        && (num(value['lighten']) !== null && value['color'] === undefined
            || value['lighten'] === undefined && isEditableColor(value['color']) && isChannel(value['intensity'])
                && (value['blend'] === undefined || value['blend'] === 'normal' || value['blend'] === 'screen'));
}

export function tintKind(tint: JsonObject): TintKind {
    return tint['color'] === undefined ? 'lighten' : tint['blend'] === 'screen' ? 'screen' : 'mix';
}

/** The tint doing another thing on the same side; between the two with a colour, it keeps the colour and the intensity. */
export function withTintKind(tint: JsonObject, kind: string): JsonObject {
    const { direction } = tint;
    if (kind === 'lighten') {
        return { direction, lighten: 20 };
    }
    const colored = tint['color'] === undefined ? { direction, color: { red: 255, green: 255, blue: 255 }, intensity: 30 } : unknownKeys(tint, ['blend']);
    return kind === 'screen' ? { ...colored, blend: 'screen' } : colored;
}

interface StyleGroupCopy {
    values: JsonObject;
    whole: unknown;
}

/** The settings of one kind of thing. A value the editor cannot read is kept, and saved unchanged. */
class StyleGroup {
    private values: JsonObject = {};
    private extra: JsonObject = {};
    /** The whole value, when it is not an object of settings. */
    whole: unknown = undefined;

    constructor(value: unknown, private readonly settings: readonly StyleSetting[]) {
        if (isSet(value) && (!isRecord(value) || isTemplateUse(value))) {
            this.whole = structuredClone(value);
            return;
        }
        const keys = settings.map(({ key }) => key);
        this.values = structuredClone(Object.fromEntries(Object.entries(asRecord(value)).filter(([key, entry]) => keys.includes(key as StyleKey) && isSet(entry))));
        this.extra = unknownKeys(value, keys);
    }

    get(key: StyleKey): unknown {
        return this.values[key];
    }

    set(key: StyleKey, value: unknown): void {
        if (value === null) {
            delete this.values[key];
        } else {
            this.values[key] = structuredClone(value);
        }
    }

    unset(): void {
        this.whole = undefined;
        this.values = {};
    }

    /** What it holds now, apart from later edits. */
    copy(): StyleGroupCopy {
        return structuredClone({ values: this.values, whole: this.whole });
    }

    restore(copy: StyleGroupCopy): void {
        ({ values: this.values, whole: this.whole } = structuredClone(copy));
    }

    get count(): number {
        return this.whole !== undefined ? 1 : Object.keys(this.values).length;
    }

    getSnakeParams(): unknown {
        if (this.whole !== undefined) {
            return structuredClone(this.whole);
        }
        const ordered = this.settings.filter(({ key }) => key in this.values).map(({ key }): [string, unknown] => [key, this.values[key]]);
        const built = structuredClone({ ...Object.fromEntries(ordered), ...this.extra });
        return hasKeys(built) ? built : undefined;
    }
}

/** A section's `appearance.graphic_styles`: how the game shades its spheres, beveled blocks and default walls. */
export class GraphicStyles {
    private readonly groups: Record<StyleGroupKey, StyleGroup>;
    private readonly extra: JsonObject;
    /** The whole value, when it is not an object of styles: kept, and saved unchanged. */
    whole: unknown = undefined;

    constructor(value: unknown = undefined) {
        if (isSet(value) && (!isRecord(value) || isTemplateUse(value))) {
            this.whole = structuredClone(value);
        }
        const styles = this.whole === undefined ? asRecord(value) : {};
        this.extra = unknownKeys(styles, GROUP_KEYS);
        this.groups = Object.fromEntries(STYLE_GROUPS.map(({ key, settings }) => [key, new StyleGroup(styles[key], settings)])) as Record<StyleGroupKey, StyleGroup>;
    }

    /** The number of a setting; null when it is not set, or not a plain number. */
    number(group: StyleGroupKey, key: StyleNumberKey): number | null {
        return num(this.groups[group].get(key));
    }

    /** The entries of a setting, as saved; null when it is not set, or not a list. */
    list(group: StyleGroupKey, key: StyleListKey): readonly unknown[] | null {
        const value = this.groups[group].get(key);
        return Array.isArray(value) ? value : null;
    }

    /** The value of a setting the editor cannot edit; undefined when there is none. */
    kept(group: StyleGroupKey, setting: StyleSetting): unknown {
        const value = this.groups[group].get(setting.key);
        return isReadableStyle(setting, value) ? undefined : value;
    }

    /** The value of a whole group, when the editor cannot read it. */
    keptGroup(group: StyleGroupKey): unknown {
        return this.groups[group].whole;
    }

    /** What the section holds for a setting: its value, or that of the whole it cannot be told apart from. */
    value(group: StyleGroupKey, key: StyleKey): unknown {
        return this.whole ?? this.groups[group].whole ?? this.groups[group].get(key);
    }

    /** Sets a setting; null: not set. */
    set(group: StyleGroupKey, key: StyleKey, value: unknown): void {
        this.groups[group].set(key, value);
    }

    clearGroup(group: StyleGroupKey): void {
        this.groups[group].whole = undefined;
    }

    /** Leaves every setting of a group unset; keys the editor does not know stay. */
    unsetGroup(group: StyleGroupKey): void {
        this.groups[group].unset();
    }

    /** Takes a copy of one group, and returns how to put it back. The other groups keep what was changed meanwhile. */
    copyGroup(group: StyleGroupKey): () => void {
        const { whole } = this;
        const copy = this.groups[group].copy();
        return () => {
            this.groups[group].restore(copy);
            // a whole value cleared from this group comes back, unless another group has settings now
            if (this.whole === undefined && this.count === 0) {
                this.whole = structuredClone(whole);
            }
        };
    }

    countOf(group: StyleGroupKey): number {
        return this.groups[group].count;
    }

    /** How many settings are set; a value kept as a whole is one. */
    get count(): number {
        return this.whole !== undefined ? 1 : GROUP_KEYS.reduce((sum, key) => sum + this.countOf(key), 0);
    }

    /** The saved value; undefined when it holds nothing. */
    getSnakeParams(): unknown {
        if (this.whole !== undefined) {
            return structuredClone(this.whole);
        }
        const groups = GROUP_KEYS.map((key): [string, unknown] => [key, this.groups[key].getSnakeParams()]).filter(([, value]) => value !== undefined);
        const built: JsonObject = { ...Object.fromEntries(groups), ...structuredClone(this.extra) };
        return hasKeys(built) ? built : undefined;
    }
}

/** The styles of a section that count where another sets none, and how the editor names it. */
export interface InheritedStyles {
    source: string;
    styles: GraphicStyles;
}

/** What applies to a setting its section leaves unset. */
export interface InheritedStyle {
    source: string;
    value: unknown;
}

/**
 * What applies to a setting its section leaves unset: the first of the sections read after it that has it and, for the
 * default walls, then what the beveled blocks have. Null: the game decides.
 */
export function inheritedStyle(own: GraphicStyles, inherited: readonly InheritedStyles[], group: StyleGroupKey, key: StyleKey): InheritedStyle | null {
    const first = (of: StyleGroupKey) => inherited.find(({ styles }) => styles.value(of, key) !== undefined);
    const found = first(group);
    if (found !== undefined) {
        return { source: found.source, value: found.styles.value(group, key) };
    }
    if (group !== 'walls') {
        return null;
    }
    const blocks = own.value('beveled_blocks', key) ?? first('beveled_blocks')?.styles.value('beveled_blocks', key);
    return blocks === undefined ? null : { source: 'the beveled blocks', value: blocks };
}

/** What a setting starts with when it is turned on: for the default walls, what the beveled blocks have. */
export function startingStyle(own: GraphicStyles, inherited: readonly InheritedStyles[], group: StyleGroupKey, setting: StyleNumberSetting | StyleListSetting): number | readonly unknown[] {
    if (group === 'walls') {
        const blocks = own.value('beveled_blocks', setting.key)
            ?? inherited.map(({ styles }) => styles.value('beveled_blocks', setting.key)).find(value => value !== undefined);
        if (isNumberSetting(setting) ? typeof blocks === 'number' : Array.isArray(blocks) && blocks.length > 0) {
            return blocks as number | unknown[];
        }
    }
    return setting.start;
}

/**
 * The styles in effect in a section, as the engine takes them to draw: each setting from the first of the sections, in
 * the game's order, that has it. What a template sets comes from `saved`, the styles in effect as last saved.
 */
export function stylesInEffect(sections: readonly GraphicStyles[], saved: JsonObject | null = null): JsonObject {
    const groups = STYLE_GROUPS.map(({ key: group, settings }): [string, JsonObject] => [group, Object.fromEntries(settings.flatMap(({ key }) => {
        const value = sections.map(styles => styles.value(group, key)).find(found => found !== undefined);
        const applied = containsTemplateUse(value) ? asRecord(saved?.[group])[key] : value;
        return applied === undefined ? [] : [[key, applied]];
    }))]);
    return Object.fromEntries(groups.filter(([, settings]) => hasKeys(settings)));
}

const SPHERE_KEYS = ['light_colors', 'softness', 'degradation_direction', 'keep_graphic_defaults'];

/** The entries of a value that is the place of an effect or is inside one, as a parameter's default, told apart from the others. */
function entriesByPlace(value: JsonObject, effect: boolean): { entry: unknown; effect: boolean }[] {
    return Object.entries(value).map(([key, entry]) => ({ entry, effect: key === 'on_eat' || key === 'on_player_crash' || effect && key === 'default_value' }));
}

/**
 * True when a configuration uses a background of its own, styles or their shapes, or the game's graphics with settings, which need engine 1.9.0.
 * Those of the game's effects need a later one (`usesEffectSettings`). `effect`: the value is the graphic of an effect.
 */
export function usesStyles(value: unknown, effect = false): boolean {
    if (Array.isArray(value)) {
        return value.some(entry => usesStyles(entry));
    }
    if (!isRecord(value)) {
        return false;
    }
    return ['background_base_color', 'background_color_variation', 'graphic_styles', 'beveled_block'].some(key => isSet(value[key])) || !effect && isSet(value['default_graphic'])
        || SPHERE_KEYS.some(key => isSet(asRecord(value['sphere'])[key])) || entriesByPlace(value, effect).some(inside => usesStyles(inside.entry, inside.effect));
}

/** True when a configuration chooses the game's own effect somewhere, with or without settings, which needs engine 1.14.0. */
export function usesEffectSettings(value: unknown, effect = false): boolean {
    if (Array.isArray(value)) {
        return value.some(entry => usesEffectSettings(entry));
    }
    return isRecord(value) && (effect && isSet(value['default_graphic']) || entriesByPlace(value, effect).some(inside => usesEffectSettings(inside.entry, inside.effect)));
}
