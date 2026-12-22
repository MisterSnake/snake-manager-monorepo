import { JsonObject, bool, containsTemplateUse, hasKeys, isEditableExpression, isRecord, num, unknownKeys, withUnknownKeys } from '../utils';
import { NumericExpression } from './numericExpression';

// What the game does when an item cannot be placed where it should: `default_strategy_item_fail` in a section and
// `fail` in a fruit-list item hold one strategy or a list, tried in order until one finds a cell.

/** A whole number, or `true` for "without limit"; null when unset (`false` is kept as written). */
export type CountOrUnlimited = number | boolean | null;

const SEARCH_KEYS = ['retry', 'expand'];
const GIVE_UP_KEYS = ['ignore', 'another'];
const SINGLE_MARGIN_KEYS = ['margin', 'margin_variation'];
const SEPARATE_MARGIN_KEYS = [
    'margin_oponents', 'margin_snake', 'margin_items', 'margin_variation_oponents', 'margin_variation_snake', 'margin_variation_items'
];
const GIVE_UP_OPTION_KEYS = ['postpone', 'times', 'take_effects'];

/** The minimum distances of a search, to enemies, the snake and items (the game spells it `oponents`). */
export interface SeparateMargins {
    opponents: number | null;
    snake: number | null;
    items: number | null;
    variationOpponents: number | null;
    variationSnake: number | null;
    variationItems: number | null;
}

const NO_SEPARATE_MARGINS: SeparateMargins = {
    opponents: null, snake: null, items: null, variationOpponents: null, variationSnake: null, variationItems: null
};

/** The fields among `keys` that hold an engine variable or a calculation, by their JSON name. */
function expressionsOf(value: JsonObject, keys: readonly string[]): JsonObject {
    return structuredClone(Object.fromEntries(keys.filter(key => isEditableExpression(value[key])).map(key => [key, value[key]])));
}

/** A number, or the variable or calculation in words. */
function words(kept: unknown, value: unknown): string {
    return kept === undefined ? String(value) : `(${NumericExpression.load(kept).describe()})`;
}

/** Reads a count: a number, or a boolean; anything else is unset. */
function count(value: unknown): CountOrUnlimited {
    return num(value) ?? bool(value);
}

/** Writes the key when the value is set. */
function put(target: JsonObject, key: string, value: unknown): void {
    if(value !== null && value !== undefined){
        target[key] = value;
    }
}

/** Searches for a valid cell: `retry`, `expand` and margins. */
export class SearchStrategy {
    readonly kind = 'search';
    /** `false` or unset: only the original cell or region; a number of cells; `true`: without limit. */
    expand: CountOrUnlimited = null;
    /** `false` or unset: no retries; a number of later turns; `true`: without limit. */
    retry: CountOrUnlimited = null;
    /** One margin for everything (`margin`, `margin_variation`) or one per kind of thing. */
    separateMargins = false;
    margin: number | null = null;
    marginVariation: number | null = null;
    separate: SeparateMargins = { ...NO_SEPARATE_MARGINS };
    /** Variables and calculations in place of numbers (which are then null), by JSON name. */
    kept: JsonObject = {};
    extra: JsonObject = {};

    /**
     * Reads the margins of one form only (separate when there is no `margin` and a separate one is set); the keys of
     * the other form stay in `extra`, as the game reads them.
     */
    static load(value: JsonObject): SearchStrategy {
        const strategy = new SearchStrategy();
        strategy.separateMargins = value.margin === undefined && SEPARATE_MARGIN_KEYS.some(key => value[key] !== undefined);
        strategy.extra = unknownKeys(value, [...SEARCH_KEYS, ...(strategy.separateMargins ? SEPARATE_MARGIN_KEYS : SINGLE_MARGIN_KEYS)]);
        strategy.expand = count(value.expand);
        strategy.retry = count(value.retry);
        strategy.kept = expressionsOf(value, [...SEARCH_KEYS, ...(strategy.separateMargins ? SEPARATE_MARGIN_KEYS : SINGLE_MARGIN_KEYS)]);
        strategy.readMargins(value);
        return strategy;
    }

    private readMargins(value: JsonObject): void {
        if(this.separateMargins){
            this.separate = {
                opponents: num(value.margin_oponents),
                snake: num(value.margin_snake),
                items: num(value.margin_items),
                variationOpponents: num(value.margin_variation_oponents),
                variationSnake: num(value.margin_variation_snake),
                variationItems: num(value.margin_variation_items)
            };
        }else{
            this.margin = num(value.margin);
            this.marginVariation = num(value.margin_variation);
        }
    }

    /** Switches between one margin and separate margins: the other form's values are cleared. */
    setSeparateMargins(separate: boolean): void {
        if(separate === this.separateMargins){
            return;
        }
        this.separateMargins = separate;
        this.margin = null;
        this.marginVariation = null;
        this.separate = { ...NO_SEPARATE_MARGINS };
        for(const key of [...SINGLE_MARGIN_KEYS, ...SEPARATE_MARGIN_KEYS]){
            delete this.kept[key];
        }
        // values of the new form kept as unmodelled keys are edited from now on
        const keys = separate ? SEPARATE_MARGIN_KEYS : SINGLE_MARGIN_KEYS;
        this.readMargins(this.extra);
        Object.assign(this.kept, expressionsOf(this.extra, keys));
        this.extra = unknownKeys(this.extra, keys);
    }

    getSnakeParams(): JsonObject {
        const result: JsonObject = {};
        put(result, 'retry', this.retry);
        put(result, 'expand', this.expand);
        Object.assign(result, structuredClone(this.kept));
        // the game takes an entry for a search only when it has `retry` or `expand`: without them it skips it
        if(result.retry === undefined && result.expand === undefined && this.extra.retry === undefined && this.extra.expand === undefined){
            result.expand = false;
        }
        if(this.separateMargins){
            put(result, 'margin_oponents', this.separate.opponents);
            put(result, 'margin_snake', this.separate.snake);
            put(result, 'margin_items', this.separate.items);
            put(result, 'margin_variation_oponents', this.separate.variationOpponents);
            put(result, 'margin_variation_snake', this.separate.variationSnake);
            put(result, 'margin_variation_items', this.separate.variationItems);
        }else{
            put(result, 'margin', this.margin);
            put(result, 'margin_variation', this.marginVariation);
        }
        return withUnknownKeys(result, this.extra);
    }

    clone(): SearchStrategy {
        return Object.assign(new SearchStrategy(), this, {
            separate: { ...this.separate }, kept: structuredClone(this.kept), extra: structuredClone(this.extra)
        });
    }

    describe(): string {
        const expand = this.expand === true ? 'expand without limit'
            : typeof this.expand === 'number' || this.kept.expand !== undefined ? `expand ${words(this.kept.expand, this.expand)}` : 'original place';
        const parts = [expand];
        if(this.retry === true){
            parts.push('retry without limit');
        }else if(typeof this.retry === 'number' || this.kept.retry !== undefined){
            parts.push(`retry ${words(this.kept.retry, this.retry)}`);
        }
        if(this.separateMargins){
            const margins = ([['enemies', 'margin_oponents', this.separate.opponents], ['snake', 'margin_snake', this.separate.snake],
                ['items', 'margin_items', this.separate.items]] as const)
                .filter(([, key, value]) => value !== null || this.kept[key] !== undefined)
                .map(([name, key, value]) => `${name} ${words(this.kept[key], value)}`);
            if(margins.length > 0){
                parts.push(`margins: ${margins.join(', ')}`);
            }
        }else if(this.margin !== null || this.kept.margin !== undefined){
            parts.push(`margin ${words(this.kept.margin, this.margin)}`);
        }
        return `Search: ${parts.join(', ')}`;
    }
}

/** Where a postponed item goes back in the queue: the front (`true`) or a number of places back. */
export type Postpone = true | number | null;

/** Gives up on the item: `ignore` discards it, `another` also places the next item instead. */
export class GiveUpStrategy {
    readonly kind = 'giveUp';
    placeNext = false;
    postpone: Postpone = null;
    /** At most this many postponements, then discarded; null: no limit. */
    times: number | null = null;
    /** Discount its fruit when it is finally discarded. */
    takeEffects = false;
    /** `take_effects` as loaded (it may be `{discount_fruit: true}`), saved unchanged while it stays on. */
    private takeEffectsLoaded: unknown = undefined;
    /** Variables and calculations in place of `postpone` and `times`. */
    kept: JsonObject = {};
    /** Keys next to `ignore` / `another`. */
    extra: JsonObject = {};
    /** Keys of the options object the editor does not model. */
    optionsExtra: JsonObject = {};
    /** True when the loaded options were an object (`{ignore: {}}`), kept even with no options set. */
    private optionsAsObject = false;

    static load(value: JsonObject): GiveUpStrategy {
        const strategy = new GiveUpStrategy();
        strategy.placeNext = value.another !== undefined;
        const options = strategy.placeNext ? value.another : value.ignore;
        strategy.extra = unknownKeys(value, GIVE_UP_KEYS);
        if(isRecord(options)){
            strategy.optionsAsObject = true;
            strategy.optionsExtra = unknownKeys(options, GIVE_UP_OPTION_KEYS);
            const postpone = options.postpone;
            strategy.postpone = postpone === true ? true : num(postpone);
            strategy.times = num(options.times);
            strategy.kept = expressionsOf(options, ['postpone', 'times']);
            strategy.takeEffects = options.take_effects === true || isRecord(options.take_effects);
            strategy.takeEffectsLoaded = strategy.takeEffects ? structuredClone(options.take_effects) : undefined;
        }
        return strategy;
    }

    getSnakeParams(): JsonObject {
        const options: JsonObject = {};
        put(options, 'postpone', this.postpone);
        put(options, 'times', this.times);
        Object.assign(options, structuredClone(this.kept));
        if(this.takeEffects){
            options.take_effects = this.takeEffectsLoaded !== undefined ? structuredClone(this.takeEffectsLoaded) : true;
        }
        const withExtra = withUnknownKeys(options, this.optionsExtra);
        const value = hasKeys(withExtra) || this.optionsAsObject ? withExtra : true;
        return withUnknownKeys({ [this.placeNext ? 'another' : 'ignore']: value }, this.extra);
    }

    clone(): GiveUpStrategy {
        return Object.assign(new GiveUpStrategy(), this, {
            kept: structuredClone(this.kept), extra: structuredClone(this.extra), optionsExtra: structuredClone(this.optionsExtra)
        });
    }

    describe(): string {
        const parts = [this.placeNext ? 'Discard and place the next one' : 'Discard'];
        if(this.postpone === true){
            parts.push('postpone to the front');
        }else if(this.postpone !== null || this.kept.postpone !== undefined){
            parts.push(`postpone ${words(this.kept.postpone, this.postpone)} places`);
        }
        if((this.postpone !== null || this.kept.postpone !== undefined) && (this.times !== null || this.kept.times !== undefined)){
            parts.push(`at most ${words(this.kept.times, this.times)} times`);
        }
        if(this.takeEffects){
            parts.push('then apply its fruit discount');
        }
        return parts.join(', ');
    }
}

/** A strategy the editor does not edit (a template use, or a value it cannot read): saved unchanged. */
export class RawStrategy {
    readonly kind = 'raw';
    constructor(public value: unknown) {}

    getSnakeParams(): unknown {
        return structuredClone(this.value);
    }

    clone(): RawStrategy {
        return new RawStrategy(structuredClone(this.value));
    }

    describe(): string {
        return JSON.stringify(this.value);
    }
}

export type FailStrategy = SearchStrategy | GiveUpStrategy | RawStrategy;

/** Reads one strategy. A value with both search and give-up keys, holding a template use, or itself a calculation is kept raw. */
export function loadFailStrategy(value: unknown): FailStrategy {
    if(!isRecord(value) || containsTemplateUse(value) || isEditableExpression(value)){
        return new RawStrategy(structuredClone(value));
    }
    const givesUp = GIVE_UP_KEYS.filter(key => value[key] !== undefined);
    const searches = SEARCH_KEYS.some(key => value[key] !== undefined);
    if(givesUp.length === 0){
        return SearchStrategy.load(value);
    }
    const options = value[givesUp[0]];
    const readable = givesUp.length === 1 && !searches && (options === true || (isRecord(options) && !isEditableExpression(options)));
    return readable ? GiveUpStrategy.load(value) : new RawStrategy(structuredClone(value));
}

/** An ordered list of strategies; empty means "use the default" and is left out of the saved configuration. */
export class FailStrategyList {
    strategies: FailStrategy[] = [];
    /** Loaded as one strategy, not a list: saved the same way while it holds exactly one. */
    private single = false;
    /** Loaded as `[]`: saved that way while it stays empty (an emptied list is left out). */
    private loadedEmpty = false;

    /** True when it is saved as one strategy, not a list. */
    get savedAsSingle(): boolean {
        return this.single && this.strategies.length === 1;
    }

    loadConfiguration(configurationObject: unknown): void {
        this.single = !Array.isArray(configurationObject);
        const values = Array.isArray(configurationObject) ? configurationObject : [configurationObject];
        this.strategies = values.map(loadFailStrategy);
        this.loadedEmpty = values.length === 0;
    }

    /** Adds a strategy at the end: the list is no longer the one loaded empty. */
    add(strategy: FailStrategy): void {
        this.strategies = [...this.strategies, strategy];
        this.loadedEmpty = false;
    }

    remove(strategy: FailStrategy): void {
        this.strategies = this.strategies.filter(s => s !== strategy);
    }

    /** Moves the strategy one place up (-1) or down (+1). */
    move(strategy: FailStrategy, offset: -1 | 1): void {
        const from = this.strategies.indexOf(strategy);
        const to = from + offset;
        if(from < 0 || to < 0 || to >= this.strategies.length){
            return;
        }
        const strategies = [...this.strategies];
        [strategies[from], strategies[to]] = [strategies[to], strategies[from]];
        this.strategies = strategies;
    }

    /** One strategy or a list, or null when the list is empty. */
    getSnakeParams(): unknown {
        if(this.strategies.length === 0){
            return this.loadedEmpty ? [] : null;
        }
        const values = this.strategies.map(strategy => strategy.getSnakeParams());
        return this.single && values.length === 1 ? values[0] : values;
    }

    clone(): FailStrategyList {
        return Object.assign(new FailStrategyList(), {
            strategies: this.strategies.map(strategy => strategy.clone()), single: this.single, loadedEmpty: this.loadedEmpty
        });
    }

    static from(value: unknown): FailStrategyList {
        const list = new FailStrategyList();
        list.loadConfiguration(value);
        return list;
    }
}

/** The list the game uses when no section sets one (its documented default). */
export const ENGINE_DEFAULT_FAIL_STRATEGIES: readonly JsonObject[] = [
    { retry: 3, margin: 6 },
    { retry: 3, expand: 3, margin: 6 },
    { retry: 3, expand: true, margin: 4 }
];

/** The strategies the game uses while a list is empty, and where they come from. */
export interface InheritedStrategies {
    /** For example "the map's general section" or "the game's default". */
    source: string;
    strategies: readonly FailStrategy[];
}

/**
 * What applies to an empty list: the first non-empty list among `sources` (in the order the game reads them), else
 * the game's default.
 */
export function inheritStrategies(sources: readonly { source: string; list: FailStrategyList | null }[]): InheritedStrategies {
    const found = sources.find(source => (source.list?.strategies.length ?? 0) > 0);
    return found !== undefined && found.list !== null
        ? { source: found.source, strategies: found.list.strategies }
        : { source: "the game's default", strategies: FailStrategyList.from(structuredClone(ENGINE_DEFAULT_FAIL_STRATEGIES)).strategies };
}

/** True when the value is something the game reads as strategies (an object or a list), else it is kept raw. */
export function isFailStrategyValue(value: unknown): boolean {
    return Array.isArray(value) || isRecord(value);
}
