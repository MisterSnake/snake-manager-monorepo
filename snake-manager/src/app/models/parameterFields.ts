import { TEMPLATE_USE_KEYS, isRecord } from '../utils';
import { kindLabel } from './templateLibrary';

type Path = readonly (string | number)[];

/** `a.b.0`: keys, and digits as list indexes; empty is no step. */
function steps(text: string | null): (string | number)[] {
    return text === null || text === '' ? [] : text.split('.').map(step => /^\d+$/.test(step) ? Number(step) : step);
}

/**
 * The place in a template body of the field a click landed on. The editors mark a field that can be made a parameter
 * with `data-param-field` (its keys, relative to where it is; empty for the whole value) and the elements holding it
 * with `data-param-scope` (the keys or list index that lead to it). Null when the click is on no marked field inside
 * `root`, the body's element.
 */
export function fieldPathAt(target: EventTarget | null, root: Element): (string | number)[] | null {
    if (!(target instanceof Element)) {
        return null;
    }
    const field = target.closest('[data-param-field]');
    if (field === null || !root.contains(field)) {
        return null;
    }
    const path = steps(field.getAttribute('data-param-field'));
    for (let node = field.parentElement; node !== null && node !== root; node = node.parentElement) {
        path.unshift(...steps(node.getAttribute('data-param-scope')));
    }
    return path;
}

/** The field names the editors show, by JSON key. */
const LABELS: Readonly<Record<string, string>> = {
    // a failure strategy
    expand: 'Where: cells to grow',
    retry: 'If none is free: turns to try again',
    margin: 'Minimum distance (cells)',
    margin_variation: 'Lowered by, per rejected cell',
    margin_oponents: 'Enemies: minimum distance',
    margin_snake: 'Snake: minimum distance',
    margin_items: 'Items: minimum distance',
    margin_variation_oponents: 'Enemies: lowered by, per rejected cell',
    margin_variation_snake: 'Snake: lowered by, per rejected cell',
    margin_variation_items: 'Items: lowered by, per rejected cell',
    ignore: 'Discard it',
    another: 'Discard it and place the next one',
    postpone: 'Postpone it first: places back',
    times: 'At most (times)',
    take_effects: 'Count it as eaten when discarded',
    // an item
    x: 'Position x',
    y: 'Position y',
    conditions: 'Condition to appear',
    on_eat: 'When it is eaten',
    add_score: 'Score',
    add_to_fruit_count: 'Required fruits it counts for',
    grow_snake: 'Cells the snake grows',
    remove_item: 'Removed from the board when eaten',
    continue_with_secuency: 'Eating it places the next item of the queue',
    on_put: 'When it is placed',
    discount_item: 'Weight for the item limit',
    set_conditions: 'Actions',
    enable_repeat: 'Repetition',
    quantity: 'Times',
    delay: 'Queue position',
    fail: 'When it cannot be placed',
    graphic: 'Look',
    use_item_list_secuency: 'How it uses the item queue',
    wait_for_conditions: 'Waits for its condition',
    put_as_next_secuency_item: 'Placed as the next queued item',
    // an action
    global_condition_name: 'Game variable',
    map_condition_name: 'Map variable',
    life_condition_name: 'Life variable',
    set_value: 'New value',
    add_to_value: 'Add',
    subtract_from_value: 'Subtract',
    multiply_value_by: 'Multiply by',
    // a condition
    is_not_true: 'Not',
    and: 'All of',
    or: 'Any of',
    secuency: 'All of, in order',
    compare_equal: 'Numbers are equal',
    verify_range: 'Number within a range',
    value: 'Number',
    min: 'Minimum',
    max: 'Maximum',
    // a map section
    game_speed: 'Game speed',
    fruit_required: 'Fruit required',
    simultaneous_fruits: 'Simultaneous fruit',
    dimensions: 'Board dimensions',
    size_x: 'X',
    size_y: 'Y',
    snake: 'Snake',
    size: 'Size',
    default_strategy_item_fail: 'When an item cannot be placed',
    on_start: 'When the map starts',
    on_finish: 'When the map is cleared',
    on_die: 'When a life is lost',
    base_color: "Map's color",
    background_base_color: 'Background color',
    background_color_variation: 'Background variation',
    color_variation: 'Color variation',
    // its graphics (`on_eat` inside `graphic` and `graphic_defaults` is named apart)
    appearance: 'Map graphics',
    graphic_defaults: 'Graphics',
    head: 'Head',
    body: 'Body',
    entity: 'Graphic',
    item: 'Item',
    normal_enemy: 'Normal enemy',
    erratic_enemy: 'Erratic enemy',
    walls: 'Walls',
    on_player_crash: 'Crash effect',
    default_graphic: "Game's default",
    color: 'Color',
    eyes_color: 'Eyes',
    pupils_color: 'Pupils',
    border_color: 'Outline color',
    leaves_color: 'Leaves',
    stem_color: 'Stem',
    turns_per_lap: 'Turns per lap',
    // of the game's effects
    duration: 'Duration',
    reach: 'Reach',
    rays: 'Rays',
    rotation: 'Rotation',
    movement: 'Movement',
    fade_from: 'Fades out from',
    colors: 'Colors of the stars',
    points: 'Points',
    graphic_styles: 'Styles',
    spheres: 'Spheres',
    beveled_blocks: 'Beveled blocks',
    light_colors: 'Light colors',
    softness: 'Softness',
    degradation_direction: 'Direction of the light',
    beveled_proportion: 'Bevel proportion',
    bevel_composition: 'Tint of the sides',
    transparency: 'Transparency',
    red: 'Red',
    green: 'Green',
    blue: 'Blue'
};

/** What the entries of a list are called, by the key holding it (or the body's type for a body that is a list). */
const ENTRY_NAMES: Readonly<Record<string, string>> = {
    fail: 'Strategy',
    default_strategy_item_fail: 'Strategy',
    fail_strategy_list: 'Strategy',
    set_conditions: 'Action',
    action_list: 'Action',
    and: 'Condition',
    or: 'Condition',
    secuency: 'Condition',
    compare_equal: 'Number',
    value: 'Number',
    fruit_list: 'Item',
    colors: 'Color'
};

function isReferenceKey(step: string | number): step is string {
    return typeof step === 'string' && (TEMPLATE_USE_KEYS as readonly string[]).includes(step);
}

/** A strategy's row title as the strategy list shows it: "1. Search", "2. Give up", "3. Template". */
function strategyTitle(entry: unknown, index: number): string {
    const record = isRecord(entry) ? entry : {};
    const what = Object.keys(record).some(isReferenceKey) ? 'Template'
        : 'ignore' in record || 'another' in record ? 'Give up'
            : 'Search';
    return `${index + 1}. ${what}`;
}

/** One entry of a list, by the list's name. */
function entryText(listName: string | null, entry: unknown, index: number): string {
    const name = listName === null ? undefined : ENTRY_NAMES[listName];
    if (name === 'Strategy') {
        return strategyTitle(entry, index);
    }
    return name === undefined ? `Entry ${index + 1}` : `${name} ${index + 1}`;
}

/**
 * A field of a template body as the author reads it: the names the editors show ("1. Search › Minimum distance
 * (cells)"), entries of a list by position, and a template's parameter as such. A key the editor shows no name for is
 * written as it is saved.
 */
export function fieldLabel(body: unknown, path: Path, kind: string | null): string {
    if (path.length === 0) {
        return `The whole ${kindLabel(kind).toLowerCase()}`;
    }
    const parts: string[] = [];
    let current: unknown = body;
    let listName: string | null = kind;
    let action = kind === 'action';
    let reference: string | null = null;
    for (const step of path) {
        if (typeof step === 'number') {
            const entry = Array.isArray(current) ? current[step] : undefined;
            parts.push(entryText(listName, entry, step));
            action = listName !== null && ENTRY_NAMES[listName] === 'Action';
            current = entry;
            continue;
        }
        const next = isRecord(current) ? current[step] : undefined;
        if (isReferenceKey(step)) {
            const name = isRecord(next) ? next['template_name'] : next;
            reference = typeof name === 'string' ? name : '';
            parts.push(`template "${reference}"`);
        } else if (reference !== null) {
            parts.push(`its parameter "${step}"`);
            reference = null;
        } else if (step === 'on_eat' && (listName === 'graphic' || listName === 'item')) {
            parts.push('Effect when eaten');
        } else if (step === 'color' && listName === 'default_graphic' && !path.includes('on_eat') && (path.includes('graphic') || path.includes('item'))) {
            parts.push('Fruit');
        } else if (step === 'graphic_styles' && path.includes('walls')) {
            // edited in the place of the walls
            parts.push(LABELS['graphic_defaults']);
        } else if (step === 'repeat') {
            parts.push(action ? 'How many times' : 'Copies');
        } else {
            parts.push(LABELS[step] ?? step);
        }
        listName = step;
        current = next;
    }
    return parts.join(' › ');
}
