import { JsonObject, TEMPLATE_USE_KEYS, asRecord, hasKeys, isEditableExpression, isRecord, num, templatedKeys, unknownKeys, withTemplated, withUnknownKeys } from '../utils';
import { ActionList, isActionListValue } from './action';

// What a fruit-list item does when the engine places it (`on_put`) and when the snake eats it (`on_eat`), how it
// repeats itself (`enable_repeat`) and how it uses the map's item queue (`conditions.use_item_list_secuency`).
// A field the author has not touched is saved as it was loaded (an explicit default included); one set back to the
// engine default is left out.

/** A number, `true` (the engine default) or `false` (none); null when it is not set. */
export type AmountSetting = boolean | number | null;

function readAmount(value: unknown): AmountSetting | undefined {
    if (value === undefined) {
        return null;
    }
    return typeof value === 'boolean' || typeof value === 'number' ? value : undefined;
}

function readBoolean(value: unknown): boolean | null | undefined {
    if (value === undefined) {
        return null;
    }
    return typeof value === 'boolean' ? value : undefined;
}

/** `enable_repeat`: put the item back in the queue, without limit or up to `quantity` times, at the end or at `delay`. */
export class ItemRepeat {
    /** How many times at most; null: without limit. */
    quantity: number | null = null;
    /** The queue position it goes back to (0: it is the next one); null: the end of the queue. */
    delay: number | null = null;
    /** An engine variable or a calculation in place of a number, which is then null. */
    kept: Partial<Record<'quantity' | 'delay', unknown>> = {};
    extra: JsonObject = {};

    /** `true` or an object; null when the value cannot be read. */
    static load(value: unknown): ItemRepeat | null {
        const repeat = new ItemRepeat();
        if (value === true) {
            return repeat;
        }
        if (!isRecord(value) || TEMPLATE_USE_KEYS.some(key => key in value) || isEditableExpression(value)) {
            return null;
        }
        for (const key of ['quantity', 'delay'] as const) {
            if (isEditableExpression(value[key])) {
                repeat.kept[key] = structuredClone(value[key]);
            }
        }
        const quantity = value.quantity === undefined ? null : num(value.quantity);
        const delay = value.delay === undefined ? null : num(value.delay);
        if ((value.quantity !== undefined && quantity === null && repeat.kept.quantity === undefined)
            || (value.delay !== undefined && delay === null && repeat.kept.delay === undefined)) {
            return null;
        }
        return Object.assign(repeat, { quantity, delay, extra: unknownKeys(value, ['quantity', 'delay']) });
    }

    getSnakeParams(): true | JsonObject {
        const params: JsonObject = {};
        for (const key of ['quantity', 'delay'] as const) {
            const value = this.kept[key] ?? this[key];
            if (value !== null) {
                params[key] = structuredClone(value);
            }
        }
        const result = withUnknownKeys(params, this.extra);
        return hasKeys(result) ? result : true;
    }

    clone(): ItemRepeat {
        return Object.assign(new ItemRepeat(), this, { kept: structuredClone(this.kept), extra: structuredClone(this.extra) });
    }
}

/** What `on_put` and `on_eat` share: actions on variables and repetition. */
abstract class ItemEvent {
    actions: ActionList | null = null;
    /** Repetition; `false` when loaded as an explicit `false`, null when not set. */
    repeat: ItemRepeat | false | null = null;
    extra: JsonObject = {};
    /** Owned keys holding a template use or a value the editor cannot read, saved unchanged. */
    templated: JsonObject = {};

    protected abstract readonly ownedKeys: readonly string[];

    loadConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject);
        this.extra = unknownKeys(c, this.ownedKeys);
        this.templated = templatedKeys(c, this.ownedKeys);
        this.actions = null;
        this.repeat = null;
        if (c.set_conditions !== undefined && this.templated.set_conditions === undefined) {
            if (isActionListValue(c.set_conditions)) {
                this.actions = ActionList.from(c.set_conditions);
            } else {
                this.templated.set_conditions = structuredClone(c.set_conditions);
            }
        }
        if (c.enable_repeat !== undefined && this.templated.enable_repeat === undefined) {
            const repeat = c.enable_repeat === false ? false : ItemRepeat.load(c.enable_repeat);
            if (repeat === null) {
                this.templated.enable_repeat = structuredClone(c.enable_repeat);
            } else {
                this.repeat = repeat;
            }
        }
        this.loadOwn(c);
    }

    /** Reads a field this event owns: the value, or `templated` when it cannot be read. */
    protected read<T>(c: JsonObject, key: string, reader: (value: unknown) => T | undefined, fallback: T): T {
        if (this.templated[key] !== undefined) {
            return fallback;
        }
        const value = reader(c[key]);
        if (value === undefined) {
            this.templated[key] = structuredClone(c[key]);
            return fallback;
        }
        return value;
    }

    protected abstract loadOwn(c: JsonObject): void;
    protected abstract saveOwn(params: JsonObject): void;

    /** True when it repeats itself (an explicit `false` does not count). */
    get repeats(): boolean {
        return this.repeat instanceof ItemRepeat;
    }

    /** Null when nothing is set, so the item leaves the event out. */
    getSnakeParams(): JsonObject | null {
        const params: JsonObject = {};
        this.saveOwn(params);
        const actions = this.actions?.getSnakeParams() ?? null;
        if (actions !== null) {
            params.set_conditions = actions;
        }
        if (this.repeat !== null) {
            params.enable_repeat = this.repeat === false ? false : this.repeat.getSnakeParams();
        }
        const result = withUnknownKeys(withTemplated(params, this.templated), this.extra);
        return hasKeys(result) ? result : null;
    }

    protected copyTo<T extends ItemEvent>(target: T): T {
        return Object.assign(target, {
            actions: this.actions?.clone() ?? null,
            repeat: this.repeat === false || this.repeat === null ? this.repeat : this.repeat.clone(),
            extra: structuredClone(this.extra),
            templated: structuredClone(this.templated)
        });
    }
}

/** `on_put`: when the engine places the item. */
export class ItemOnPut extends ItemEvent {
    protected readonly ownedKeys = ['discount_item', 'set_conditions', 'enable_repeat'];
    /** The item's weight for `limit_item_quantity`: a number, `true` (1, the default) or `false` (does not count). */
    discountItem: AmountSetting = null;

    protected loadOwn(c: JsonObject): void {
        this.discountItem = this.read(c, 'discount_item', readAmount, null);
    }

    protected saveOwn(params: JsonObject): void {
        if (this.discountItem !== null) {
            params.discount_item = this.discountItem;
        }
    }

    clone(): ItemOnPut {
        return Object.assign(this.copyTo(new ItemOnPut()), { discountItem: this.discountItem });
    }
}

/** `on_eat`: when the snake eats the item. */
export class ItemOnEat extends ItemEvent {
    protected readonly ownedKeys = ['add_score', 'add_to_fruit_count', 'grow_snake', 'remove_item', 'continue_with_secuency', 'set_conditions', 'enable_repeat'];
    /** Score: a number, `true` (the engine's score for the level) or `false` (none). */
    addScore: AmountSetting = null;
    /** How many required fruits it discounts: a number, `true` (1) or `false` (none). */
    addToFruitCount: AmountSetting = null;
    /** How many cells the snake grows: a number, `true` (1) or `false` (none). */
    growSnake: AmountSetting = null;
    /** `false`: it stays on the board after being eaten. */
    removeItem: boolean | null = null;
    /** `false`: eating it does not place the next queued item. */
    continueWithSecuency: boolean | null = null;

    protected loadOwn(c: JsonObject): void {
        this.addScore = this.read(c, 'add_score', readAmount, null);
        this.addToFruitCount = this.read(c, 'add_to_fruit_count', readAmount, null);
        this.growSnake = this.read(c, 'grow_snake', readAmount, null);
        this.removeItem = this.read(c, 'remove_item', readBoolean, null);
        this.continueWithSecuency = this.read(c, 'continue_with_secuency', readBoolean, null);
    }

    protected saveOwn(params: JsonObject): void {
        const fields: [string, boolean | number | null][] = [
            ['add_score', this.addScore], ['add_to_fruit_count', this.addToFruitCount], ['grow_snake', this.growSnake],
            ['remove_item', this.removeItem], ['continue_with_secuency', this.continueWithSecuency]
        ];
        for (const [key, value] of fields) {
            if (value !== null) {
                params[key] = value;
            }
        }
    }

    clone(): ItemOnEat {
        return Object.assign(this.copyTo(new ItemOnEat()), {
            addScore: this.addScore, addToFruitCount: this.addToFruitCount, growSnake: this.growSnake,
            removeItem: this.removeItem, continueWithSecuency: this.continueWithSecuency
        });
    }
}

/** How an item with a condition uses the map's item queue (`conditions.use_item_list_secuency`). */
export type QueueMode = 'skip' | 'wait' | 'waitHoldingPlace' | 'outside' | 'outsideAsNext';

export const QUEUE_MODES: readonly { mode: QueueMode; label: string }[] = [
    { mode: 'skip', label: 'In the queue, skipped while its condition is false' },
    { mode: 'wait', label: 'In the queue, waiting for its condition (the queue goes on meanwhile)' },
    { mode: 'waitHoldingPlace', label: 'In the queue, waiting for its condition and holding its place' },
    { mode: 'outside', label: 'Outside the queue, placed whenever its condition becomes true' },
    { mode: 'outsideAsNext', label: 'Outside the queue, placed as the next queued item when its condition becomes true' }
];

/** The mode a `use_item_list_secuency` value means, or null when it cannot be read. */
export function readQueueMode(value: unknown): QueueMode | null {
    if (value === undefined || value === true) {
        return 'skip';
    }
    if (value === false) {
        return 'outside';
    }
    if (!isRecord(value) || TEMPLATE_USE_KEYS.some(key => key in value)) {
        return null;
    }
    const wait = value.wait_for_conditions;
    const asNext = value.put_as_next_secuency_item;
    const readable = (wait === undefined || typeof wait === 'boolean') && (asNext === undefined || typeof asNext === 'boolean')
        && !hasKeys(unknownKeys(value, ['wait_for_conditions', 'put_as_next_secuency_item']));
    if (!readable) {
        return null;
    }
    if (wait === true) {
        return asNext === false ? 'waitHoldingPlace' : 'wait';
    }
    if (asNext === undefined) {
        return 'skip';
    }
    return asNext ? 'outsideAsNext' : 'outside';
}

/** The value saved for a mode; undefined for the default (in the queue, skipped). */
export function queueModeValue(mode: QueueMode): unknown {
    switch (mode) {
        case 'skip': return undefined;
        case 'wait': return { wait_for_conditions: true };
        case 'waitHoldingPlace': return { wait_for_conditions: true, put_as_next_secuency_item: false };
        case 'outside': return false;
        case 'outsideAsNext': return { put_as_next_secuency_item: true };
    }
}
