import { JsonObject, asRecord, containsTemplateUse, hasKeys, isRecord, isSet, isTemplateUse, num, unknownKeys } from '../utils';

/** What a style is for, by its JSON key in `appearance.graphic_styles`. */
export type StyleGroupKey = 'spheres' | 'beveled_blocks' | 'walls';
export type StyleNumberKey = 'softness' | 'degradation_direction' | 'beveled_proportion' | 'size' | 'transparency';
export type StyleListKey = 'light_colors' | 'bevel_composition';
export type StyleKey = StyleNumberKey | StyleListKey | 'color';

interface StyleSettingBase {
    label: string;
    /** What it does, under its name. */
    about: string;
}
/** A number with its limits, those of the engine's schema (a spec compares them). */
export interface NumberSetting<Key extends string = string> extends StyleSettingBase {
    key: Key;
    min: number;
    max: number;
    unit: '%' | '°' | '';
    /** The value it starts with when it is turned on. */
    start: number;
    /** True to mark `start` under the slider, as the game's own value. */
    mark?: boolean;
}
/** A colour. The value the game uses is in the engine's schema, or is the map's. */
export interface ColorSetting<Key extends string = 'color' | 'eyes_color' | 'pupils_color' | 'leaves_color' | 'stem_color'> extends StyleSettingBase {
    key: Key;
    color: true;
}
export type StyleNumberSetting = NumberSetting<StyleNumberKey>;
export interface StyleListSetting extends StyleSettingBase {
    key: StyleListKey;
    start: readonly unknown[];
}
export type StyleSetting = StyleNumberSetting | StyleListSetting | ColorSetting<'color'>;

export function isColorSetting<Setting extends { key: string }>(setting: Setting): setting is Extract<Setting, ColorSetting> {
    return 'color' in setting;
}

export function isNumberSetting<Setting extends { key: string }>(setting: Setting): setting is Extract<Setting, NumberSetting> {
    return 'min' in setting;
}

/** True for a value the editor can edit: a plain number, a list, or a colour of plain numbers. Any other is kept, and saved unchanged. */
export function isReadableStyle(setting: NumberSetting | StyleListSetting | ColorSetting, value: unknown): boolean {
    if (isColorSetting(setting)) {
        return isRecord(value) && !isTemplateUse(value) && !hasKeys(unknownKeys(value, ['red', 'green', 'blue']))
            && Object.values(value).every(channel => num(channel) !== null);
    }
    return isNumberSetting(setting) ? num(value) !== null : Array.isArray(value);
}

/** The most entries the editor adds to a list; a longer loaded one is kept. */
export const MAX_LIGHTS = 10;
export const MAX_TINTS = 20;

/** The game's own sides of a block. */
export const USUAL_TINTS: readonly unknown[] = [
    { direction: 'left', lighten: 10 }, { direction: 'up', lighten: 20 }, { direction: 'right', lighten: -20 }, { direction: 'down', lighten: -30 }
];

export const PROPORTION: StyleNumberSetting = {
    key: 'beveled_proportion', label: 'Bevel proportion', about: 'How wide the slanted sides are. At 50 they meet in the centre.', min: 0, max: 50, unit: '%', start: 25
};
export const TINTS: StyleListSetting = {
    key: 'bevel_composition', label: 'Tint of the sides', about: 'Lightens, darkens or colours each slanted side.', start: USUAL_TINTS
};

export const LIGHTS: StyleListSetting = {
    key: 'light_colors', label: 'Light colours', about: 'The lights a ball fades through, from its edge to its brightest point.',
    start: [{ red: 255, green: 255, blue: 255, intensity: 60 }]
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
            { key: 'color', label: 'Colour', about: 'Only of the walls: the colour of the map stays as it is.', color: true },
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

/** True for a light the editor edits: a colour of plain numbers, with an intensity or without it. */
export function isEditableLight(value: unknown): value is JsonObject {
    return isRecord(value) && !isTemplateUse(value) && ['red', 'green', 'blue', 'intensity'].every(key => isChannel(value[key]));
}

/** True for a tint the editor edits: a side, and an amount or a colour of plain numbers. */
export function isEditableTint(value: unknown): value is JsonObject {
    return isRecord(value) && !isTemplateUse(value) && ['left', 'up', 'right', 'down'].includes(value['direction'] as string)
        && (num(value['lighten']) !== null && value['color'] === undefined
            || value['lighten'] === undefined && isRecord(value['color']) && isEditableLight({ ...asRecord(value['color']), intensity: value['intensity'] }));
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

/** True when a configuration uses a background of its own, styles or their shapes, or the game's graphics with settings, which need engine 1.9.0. */
export function usesStyles(value: unknown): boolean {
    if (Array.isArray(value)) {
        return value.some(usesStyles);
    }
    if (!isRecord(value)) {
        return false;
    }
    return ['background_base_color', 'background_color_variation', 'graphic_styles', 'beveled_block', 'default_graphic'].some(key => isSet(value[key]))
        || SPHERE_KEYS.some(key => isSet(asRecord(value['sphere'])[key])) || Object.values(value).some(usesStyles);
}
