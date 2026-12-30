import type { AccionGrafica, DireccionGrafica, EstadoGrafica } from '../engine/snake-engine';
import { JsonObject, asRecord, isRecord, str } from '../utils';
import { ColorFormula } from './colorFormula';
import { GraphicKind, GraphicParameter, isGraphicKind, isGraphicPartKind } from './templateLibrary';

/** A parameter as the editor shows it, with its default value. */
export interface GraphicControl extends GraphicParameter {
    value: unknown;
    /** A colour of a wall: it can be the one generated for each. */
    wall?: true;
}

/**
 * The controls for a graphic's parameters, in the order of its information; then those it says nothing about, as a plain
 * number or colour by their default (one with another default has no control). `kind` is the type of the graphic.
 */
export function graphicControls(body: unknown, info: readonly GraphicParameter[], kind: string): GraphicControl[] {
    const defaults = new Map<string, unknown>();
    const walk = (value: unknown): void => {
        if (Array.isArray(value)) {
            value.forEach(walk);
        } else if (isRecord(value)) {
            const name = str(value['template_parameter']);
            if (name === null) {
                Object.values(value).forEach(walk);
            } else if (!defaults.has(name)) {
                defaults.set(name, value['default_value']);
            }
        }
    };
    walk(body);
    const described = info.filter(parameter => defaults.has(parameter.name))
        .map(parameter => ({ ...parameter, value: defaults.get(parameter.name) }));
    const others = [...defaults].filter(([name]) => !info.some(parameter => parameter.name === name))
        .flatMap(([name, value]): GraphicControl[] => {
            const type = typeof value === 'number' ? 'number' : ColorFormula.load(value) !== null ? 'color' : null;
            return type === null ? [] : [{ name, label: name, type, value }];
        });
    return [...described, ...others].map(control => kind === 'graphic_wall' && control.type === 'color' ? { ...control, wall: true } : control);
}

/** True when the graphic reads a value of the game or the map, such as the map's colour. */
export function readsVariables(value: unknown): boolean {
    if (typeof value === 'string') {
        return /^\s*\{\{\s*(game_\w+|map_\w+|cell_generated_color)\s*\}\}\s*$/.test(value);
    }
    const children = Array.isArray(value) ? value : isRecord(value) ? Object.values(value) : [];
    return children.some(readsVariables);
}

/** The situations a preview can show, each with its first value as the one it starts with. */
export interface GraphicSituations {
    direction: DireccionGrafica[];
    state: EstadoGrafica[];
    action: AccionGrafica[];
}
type Aspect = keyof GraphicSituations;

/** The first value is the one an element normally has. */
const VALUES: { [A in Aspect]: GraphicSituations[A] } = {
    direction: ['right', 'down', 'left', 'up'],
    state: ['normal', 'poisoned', 'burned', 'frozen', 'electrocuted', 'dead', 'initial'],
    action: ['moving', 'eating', 'crashing_wall', 'crashing_enemy', 'initialization', 'nothing']
};
/** Other names of the same values. */
const SAME: Readonly<Record<Aspect, Readonly<Record<string, string>>>> = {
    direction: {}, state: { death: 'dead' }, action: { normal: 'moving', eat_fruit: 'eating' }
};
/** What the game tells the graphic of each type: the rest makes no difference to it. */
const ASPECTS: Readonly<Partial<Record<GraphicKind, readonly Aspect[]>>> = {
    graphic_snake_head: ['direction', 'state', 'action'],
    graphic_snake_body: ['direction', 'state'],
    graphic_enemy: ['direction']
};

/** The conditions of each frame of a resolved graphic (null: always drawn), with one name per value. */
function frameConditions(definition: unknown): (JsonObject[] | null)[] {
    const animation = asRecord(definition)['animation'];
    return (Array.isArray(animation) ? animation : [animation]).filter(isRecord).map(frame => {
        // they go beside the shape or inside it
        const conditions = frame['conditions'] ?? Object.values(frame).filter(isRecord).find(shape => 'conditions' in shape)?.['conditions'];
        if (conditions === undefined) {
            return null;
        }
        return (Array.isArray(conditions) ? conditions : [conditions]).filter(isRecord).map(condition =>
            Object.fromEntries(Object.entries(condition)
                .filter(([, value]) => value !== 'any')
                .map(([aspect, value]) => [aspect, SAME[aspect as Aspect]?.[String(value)] ?? value])));
    });
}

/**
 * The directions, states and actions a graphic (resolved) draws differently: the normal one and those its frames name,
 * without the ones that show the same frames. A list of one value leaves nothing to choose.
 */
export function graphicSituations(kind: string, definition: unknown): GraphicSituations {
    const frames = frameConditions(definition);
    const rotate = asRecord(definition)['rotate'];
    const turns = rotate !== undefined && rotate !== false;
    const values = <A extends Aspect>(aspect: A): GraphicSituations[A] => {
        const all: readonly string[] = VALUES[aspect];
        if (!isGraphicKind(kind) || !(ASPECTS[kind]?.includes(aspect) ?? false)) {
            return all.slice(0, 1) as GraphicSituations[A];
        }
        if (aspect === 'direction' && turns) {
            return [...all] as GraphicSituations[A];
        }
        const named = new Set(frames.flatMap(conditions => conditions ?? []).map(condition => condition[aspect]));
        const seen = new Set<string>();
        return all.filter((value, index) => {
            if (index > 0 && !named.has(value)) {
                return false;
            }
            // what is left to hold for each frame once this aspect has the value
            const shown = JSON.stringify(frames.map(conditions => conditions?.filter(condition => [undefined, value].includes(condition[aspect] as string | undefined))
                .map(condition => Object.entries(condition).filter(([key]) => key !== aspect)) ?? null));
            return !seen.has(shown) && seen.add(shown);
        }) as GraphicSituations[A];
    };
    return { direction: values('direction'), state: values('state'), action: values('action') };
}

const HIDDEN = '(graphic)';

/** A copy of a configuration without the content of its graphic templates, which the editor never shows as JSON. */
export function withoutGraphicContent<T>(value: T): T {
    const walk = (item: unknown): unknown => {
        if (Array.isArray(item)) {
            return item.map(walk);
        }
        if (!isRecord(item)) {
            return item;
        }
        const kind = str(asRecord(item['_editor'])['kind']);
        if ('template_name' in item && 'template_value' in item && (isGraphicKind(kind) || isGraphicPartKind(kind))) {
            const { inner_templates, ...rest } = item;
            void inner_templates;
            return { ...rest, template_value: HIDDEN };
        }
        return Object.fromEntries(Object.entries(item).map(([key, child]) => [key, walk(child)]));
    };
    return walk(value) as T;
}
