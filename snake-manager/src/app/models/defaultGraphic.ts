import type { LugarGrafica, ParametrosGraficaPorDefecto } from '../engine/snake-engine';
import { JsonObject, asRecord, containsTemplateUse, hasKeys, isRecord, isTemplateUse, num, unknownKeys } from '../utils';
import {
    ColorSetting, LIGHTS, NumberSetting, OUTLINE, PROPORTION, SOFTNESS, StyleGroupKey, StyleListSetting, TINTS, TRANSPARENCY, WALL_SIZE, isColorSetting, isNumberSetting
} from './graphicStyles';

/** The places that can have the game's own graphic with settings: as the engine names them, and a wall zone. */
export type DefaultGraphicPlace = 'snake.head' | 'snake.body' | 'item.entity' | 'normal_enemy.entity' | 'erratic_enemy.entity' | 'walls.entity' | 'walls.zone';

export type DefaultGraphicSetting = ColorSetting | NumberSetting | StyleListSetting;

const color = (key: ColorSetting['key'], label: string): ColorSetting => ({ key, label, about: '', color: true });
const EYES = color('eyes_color', 'Eyes');
const PUPILS = color('pupils_color', 'Pupils');
const TURNS: NumberSetting = {
    key: 'turns_per_lap', label: 'Turns per lap', about: 'Game turns its balls take to go around once: fewer is faster.', min: 1, max: 100, unit: '', start: 7, mark: true
};
const ENEMY = [color('color', 'Color'), EYES, PUPILS, LIGHTS, SOFTNESS, TURNS];

/** The settings of the game's graphic in each place, in the order shown. Those of all the walls are in `graphic_styles.walls`. */
export const DEFAULT_GRAPHIC_FIELDS: Readonly<Record<DefaultGraphicPlace, readonly DefaultGraphicSetting[]>> = {
    'snake.head': [color('color', 'Color'), EYES, PUPILS, LIGHTS, SOFTNESS],
    'snake.body': [color('color', 'Color'), LIGHTS, SOFTNESS],
    'item.entity': [color('color', 'Fruit'), color('leaves_color', 'Leaves'), color('stem_color', 'Stem'), LIGHTS, SOFTNESS],
    'normal_enemy.entity': ENEMY,
    'erratic_enemy.entity': ENEMY,
    'walls.entity': [],
    'walls.zone': [color('color', 'Color'), OUTLINE, PROPORTION, WALL_SIZE, TRANSPARENCY, TINTS]
};

/** The node of the engine's schema that describes each of them. */
export const DEFAULT_GRAPHIC_DEFINITIONS: Readonly<Record<DefaultGraphicPlace, string>> = {
    'snake.head': 'graphic_default_snake_head',
    'snake.body': 'graphic_default_snake_body',
    'item.entity': 'graphic_default_item',
    'normal_enemy.entity': 'graphic_default_normal_enemy',
    'erratic_enemy.entity': 'graphic_default_erratic_enemy',
    'walls.entity': 'graphic_default_walls',
    'walls.zone': 'graphic_default_wall_zone'
};

/** The place as one that takes the game's graphic; null for an effect. */
export function defaultGraphicPlace(place: LugarGrafica | DefaultGraphicPlace | null): DefaultGraphicPlace | null {
    return place !== null && place in DEFAULT_GRAPHIC_FIELDS ? place as DefaultGraphicPlace : null;
}

/** The place the engine draws for it: a zone has the game's walls. */
export function drawnPlace(place: LugarGrafica | DefaultGraphicPlace): LugarGrafica {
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

/** The values the engine's schema says that the game uses in a place, by setting (the colours and what only the default graphics have). */
export function gameDefaults(schema: unknown, place: DefaultGraphicPlace): JsonObject {
    const definition = asRecord(asRecord(asRecord(schema)['$defs'])[DEFAULT_GRAPHIC_DEFINITIONS[place]]);
    const settings = asRecord(asRecord(asRecord(definition['properties'])['default_graphic'])['properties']);
    return Object.fromEntries(Object.entries(settings).map(([key, setting]): [string, unknown] => [key, asRecord(setting)['default']])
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

/** What a number or a list starts with when it is turned on: what is in effect, where it can be edited. */
export function startingSetting(setting: NumberSetting | StyleListSetting, inEffect: unknown): number | readonly unknown[] {
    if (isNumberSetting(setting)) {
        return num(inEffect) ?? setting.start;
    }
    return Array.isArray(inEffect) && inEffect.length > 0 ? inEffect : setting.start;
}
