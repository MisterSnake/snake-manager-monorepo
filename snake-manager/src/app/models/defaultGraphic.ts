import type { LugarGrafica, ParametrosGraficaPorDefecto } from '../engine/snake-engine';
import { JsonObject, asRecord, containsTemplateUse, hasKeys, isRecord, isTemplateUse, num, unknownKeys } from '../utils';
import {
    ChoiceSetting, ColorListSetting, ColorSetting, LIGHTS, NumberSetting, OUTLINE, PROPORTION, SOFTNESS, StyleGroupKey, StyleListSetting, TINTS, TRANSPARENCY, WALL_SIZE,
    isChoiceSetting, isColorSetting, isNumberSetting
} from './graphicStyles';

/** The places that can have the game's own graphic with settings: as the engine names them, and a wall zone. The effect of a zone is that of any wall. */
export type DefaultGraphicPlace = LugarGrafica | 'walls.zone';

export type DefaultGraphicSetting = ColorSetting | NumberSetting | StyleListSetting | ChoiceSetting | ColorListSetting;

const color = (key: ColorSetting['key'], label: string): ColorSetting => ({ key, label, about: '', color: true });
const EYES = color('eyes_color', 'Eyes');
const PUPILS = color('pupils_color', 'Pupils');
const TURNS: NumberSetting = {
    key: 'turns_per_lap', label: 'Turns per lap', about: 'Game turns its balls take to go around once: fewer is faster.', min: 1, max: 100, unit: '', start: 7, mark: true
};
const ENEMY = [color('color', 'Color'), EYES, PUPILS, LIGHTS, SOFTNESS, TURNS];

const inGroup = (group: string, settings: readonly DefaultGraphicSetting[]) => settings.map((setting): DefaultGraphicSetting => ({ ...setting, group }));

/** The settings of an effect: those of its shapes, then what every effect has, with the reach and the fade the game uses in that place. */
const effect = (shapes: readonly DefaultGraphicSetting[], reach: number, fade: number) => [
    ...inGroup('Look', [
        ...shapes,
        { key: 'size', label: 'Size', about: 'Of its shapes, compared with their usual size.', min: 1, max: 200, unit: '%', start: 100, mark: true },
        TRANSPARENCY
    ]),
    ...inGroup('Spread', [
        { key: 'reach', label: 'Reach', about: 'How far it spreads.', min: 0, max: 10, step: 0.1, unit: 'cells', start: reach, mark: true },
        { key: 'rays', label: 'Rays', about: 'The directions in which it spreads.', min: 1, max: 16, unit: '', start: 8, mark: true },
        { key: 'rotation', label: 'Rotation', about: 'How much it turns until it ends; below 0, counterclockwise.', min: -720, max: 720, unit: '°', start: 0, mark: true },
        {
            key: 'movement', label: 'Movement', about: 'How its speed changes as it spreads.', start: 'slow_down',
            options: [{ key: 'slow_down', label: 'Slows down' }, { key: 'steady', label: 'Steady' }, { key: 'speed_up', label: 'Speeds up' }]
        }
    ]),
    ...inGroup('Time', [
        { key: 'duration', label: 'Duration', about: 'How many turns of the game it lasts.', min: 1, max: 100, unit: 'turns', start: 10, mark: true },
        { key: 'fade_from', label: 'Fades out from', about: 'The part of its duration after which it fades out. At 100 it does not fade.', min: 0, max: 100, unit: '%', start: fade, mark: true }
    ])
];
const STARS: readonly DefaultGraphicSetting[] = [
    {
        key: 'colors', label: 'Colors of the stars', about: 'Its stars take them in turn, a different one each turn.',
        start: [{ red: 255, green: 100, blue: 0 }, { red: 150, green: 0, blue: 0 }, { red: 255, green: 255, blue: 100 }]
    },
    { ...OUTLINE, about: 'The line around each star.' },
    { key: 'points', label: 'Points', about: 'Of each star.', min: 3, max: 12, unit: '', start: 5, mark: true }
];
const BALLS = [color('color', 'Color'), LIGHTS, SOFTNESS];

/** The settings of the game's graphic in each place, in the order shown. Those of all the walls are in `graphic_styles.walls`. */
export const DEFAULT_GRAPHIC_FIELDS: Readonly<Record<DefaultGraphicPlace, readonly DefaultGraphicSetting[]>> = {
    'snake.head': [color('color', 'Color'), EYES, PUPILS, LIGHTS, SOFTNESS],
    'snake.body': [color('color', 'Color'), LIGHTS, SOFTNESS],
    'item.entity': [color('color', 'Fruit'), color('leaves_color', 'Leaves'), color('stem_color', 'Stem'), LIGHTS, SOFTNESS],
    'normal_enemy.entity': ENEMY,
    'erratic_enemy.entity': ENEMY,
    'walls.entity': [],
    'walls.zone': [color('color', 'Color'), OUTLINE, PROPORTION, WALL_SIZE, TRANSPARENCY, TINTS],
    'item.on_eat': effect(BALLS, 5, 100),
    'walls.on_player_crash': effect(STARS, 1.5, 50),
    'normal_enemy.on_player_crash': effect(BALLS, 1.8, 50),
    'erratic_enemy.on_player_crash': effect(BALLS, 1.8, 50)
};

/** The node of the engine's schema that describes each of them. */
export const DEFAULT_GRAPHIC_DEFINITIONS: Readonly<Record<DefaultGraphicPlace, string>> = {
    'snake.head': 'graphic_default_snake_head',
    'snake.body': 'graphic_default_snake_body',
    'item.entity': 'graphic_default_item',
    'normal_enemy.entity': 'graphic_default_normal_enemy',
    'erratic_enemy.entity': 'graphic_default_erratic_enemy',
    'walls.entity': 'graphic_default_walls',
    'walls.zone': 'graphic_default_wall_zone',
    'item.on_eat': 'graphic_default_eat',
    'walls.on_player_crash': 'graphic_default_wall_crash',
    'normal_enemy.on_player_crash': 'graphic_default_normal_enemy_crash',
    'erratic_enemy.on_player_crash': 'graphic_default_erratic_enemy_crash'
};

/** True for the place of an effect. */
export function isEffectPlace(place: DefaultGraphicPlace): boolean {
    return place.endsWith('.on_eat') || place.endsWith('.on_player_crash');
}

/** The place the engine draws for it: a zone has the game's walls. */
export function drawnPlace(place: DefaultGraphicPlace): LugarGrafica {
    return place === 'walls.zone' ? 'walls.entity' : place;
}

/** The settings of a value that is the game's own graphic (`{default_graphic: {...}}`); null for any other. */
export function defaultGraphicSettings(value: unknown): JsonObject | null {
    if (!isRecord(value) || hasKeys(unknownKeys(value, ['default_graphic']))) {
        return null;
    }
    const settings = value['default_graphic'];
    return isRecord(settings) && !isTemplateUse(settings) ? settings : null;
}

/** The settings as the engine takes them to draw, without those a template gives, which are not known here. */
export function drawableSettings(settings: JsonObject | null): ParametrosGraficaPorDefecto | null {
    return settings && Object.fromEntries(Object.entries(settings).filter(([, value]) => !containsTemplateUse(value)));
}

/** The game's own graphic with what the author set in it. What is not set, the game decides; keys it does not know are kept. */
export class DefaultGraphicSettings {
    private readonly values: JsonObject;

    constructor(values: JsonObject = {}) {
        this.values = structuredClone(values);
    }

    /** The saved value of a setting; undefined when it is not set. */
    get(key: string): unknown {
        return this.values[key];
    }

    /** Sets a setting; null: not set. */
    set(key: string, value: unknown): void {
        if (value === null) {
            delete this.values[key];
        } else {
            this.values[key] = structuredClone(value);
        }
    }

    copy(): DefaultGraphicSettings {
        return new DefaultGraphicSettings(this.values);
    }

    getSnakeParams(): JsonObject {
        return { default_graphic: structuredClone(this.values) };
    }
}

/** The values the engine's schema says that the game uses in a place, by setting: written there, or in the definition it refers to. */
export function gameDefaults(schema: unknown, place: DefaultGraphicPlace): JsonObject {
    const definitions = asRecord(asRecord(schema)['$defs']);
    const definition = asRecord(definitions[DEFAULT_GRAPHIC_DEFINITIONS[place]]);
    const usual = (setting: JsonObject) => setting['default'] ?? asRecord(definitions[String(setting['$ref']).replace('#/$defs/', '')])['default'];
    const settings = asRecord(asRecord(asRecord(definition['properties'])['default_graphic'])['properties']);
    return Object.fromEntries(Object.entries(settings).map(([key, setting]): [string, unknown] => [key, usual(asRecord(setting))])
        .filter(([, value]) => value !== undefined));
}

/** What a setting left unset takes from the styles in effect, and which style it is; null: the game decides. */
export function settingStyle(styles: JsonObject | null, place: DefaultGraphicPlace, setting: DefaultGraphicSetting): { source: string; value: unknown } | null {
    const groups: readonly [StyleGroupKey, string][] = place === 'walls.zone' ? [['walls', 'the settings of the walls'], ['beveled_blocks', 'the beveled blocks']]
        : isColorSetting(setting) ? [] : [['spheres', 'the style of the spheres']];
    for (const [group, source] of groups) {
        const value = asRecord(styles?.[group])[setting.key];
        if (value !== undefined) {
            return { source, value };
        }
    }
    return null;
}

/** The setting with the value the game uses in the place of an effect, as the engine's schema says; the lights and the softness the game decides by itself. */
export function withGameDefault(setting: DefaultGraphicSetting, place: DefaultGraphicPlace, defaults: JsonObject): DefaultGraphicSetting {
    const start = defaults[setting.key];
    if (!isEffectPlace(place) || isColorSetting(setting) || setting.key === 'light_colors' || setting.key === 'softness') {
        return setting;
    }
    if (isNumberSetting(setting)) {
        return { ...setting, start: num(start) ?? setting.start };
    }
    if (isChoiceSetting(setting)) {
        return { ...setting, start: setting.options.find(({ key }) => key === start)?.key ?? setting.start };
    }
    return { ...setting, start: Array.isArray(start) ? start : setting.start };
}

/** What a number, a choice or a list starts with when it is turned on: what is in effect, where it can be edited. */
export function startingSetting(setting: Exclude<DefaultGraphicSetting, ColorSetting>, inEffect: unknown): number | string | readonly unknown[] {
    if (isChoiceSetting(setting)) {
        return setting.start;
    }
    if (isNumberSetting(setting)) {
        return num(inEffect) ?? setting.start;
    }
    return Array.isArray(inEffect) && inEffect.length > 0 ? inEffect : setting.start;
}
