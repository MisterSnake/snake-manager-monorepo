import { NumericExpression } from './numericExpression';
import { JsonObject, asRecord, bool, containsTemplateUse, hasKeys, isEditableExpression, isRecord, isTemplateUse, num, str, unknownKeys, withUnknownKeys } from '../utils';

// `set_conditions`: actions that change the adventure's variables, run by map events (`on_start`, `on_finish`,
// `on_die`) and by items (`on_put`, `on_eat`). It holds one action or a list.

/** How long a variable lives: the whole game, the current map, or the current life. */
export type VariableScope = 'global' | 'map' | 'life';

/** The key that names a variable of each scope. */
export const SCOPE_KEYS: Readonly<Record<VariableScope, string>> = {
    global: 'global_condition_name',
    map: 'map_condition_name',
    life: 'life_condition_name'
};

export const VARIABLE_SCOPES: readonly { scope: VariableScope; label: string }[] = [
    { scope: 'global', label: 'Game' },
    { scope: 'map', label: 'Map' },
    { scope: 'life', label: 'Life' }
];

/** The variable a value names (`{global_condition_name: 'v'}` and the other scopes), or null. */
export function variableReference(value: unknown): { scope: VariableScope; name: string } | null {
    const record = asRecord(value);
    for (const { scope } of VARIABLE_SCOPES) {
        const name = str(record[SCOPE_KEYS[scope]]);
        if (name !== null) {
            return { scope, name };
        }
    }
    return null;
}

/** A number operation on the variable's value, named as it is saved (engine API 1.5.0). */
export type ActionOperation = 'add_to_value' | 'subtract_from_value' | 'multiply_value_by';
export const ACTION_OPERATIONS: readonly ActionOperation[] = ['add_to_value', 'subtract_from_value', 'multiply_value_by'];
export const OPERATION_WORDS: Readonly<Record<ActionOperation, string>> = {
    add_to_value: 'add', subtract_from_value: 'subtract', multiply_value_by: 'multiply'
};

/** The names the operations had before: still read, and saved while the author does not edit the value. */
type PreviousKey = 'add' | 'subtract' | 'multiply';
const PREVIOUS_KEYS: Readonly<Record<PreviousKey, ActionOperation>> = {
    add: 'add_to_value', subtract: 'subtract_from_value', multiply: 'multiply_value_by'
};
const VALUE_KEYS: readonly string[] = [...ACTION_OPERATIONS, ...Object.keys(PREVIOUS_KEYS)];

/** A number, or an engine variable or calculation as saved. */
export type ActionAmount = number | string | JsonObject;

/** The new value: set a yes/no or a number, or change the number. */
export type ActionValue =
    | { kind: 'set'; value: boolean | ActionAmount }
    | { kind: ActionOperation; amount: ActionAmount };

/** An amount as text, a variable or calculation in words. */
function words(amount: ActionAmount): string {
    return typeof amount === 'number' ? String(amount) : NumericExpression.load(amount).describe();
}

/** One action: `{<scope>_condition_name, set_value, repeat?}`. */
export class Action {
    readonly kind = 'action';
    scope: VariableScope = 'global';
    name = '';
    private _value: ActionValue | null = null;
    /** The previous name the operation was loaded with; null once the operation or the number changes. */
    private previousKey: PreviousKey | null = null;
    /** How many times it may run: `true` always, `false` once, a number at most; null: the event's default. */
    repeat: boolean | number | null = null;
    extra: JsonObject = {};
    /** Keys of an operation object (`{add: 1, ...}`) the editor does not model. */
    valueExtra: JsonObject = {};

    get value(): ActionValue | null {
        return this._value;
    }

    set value(value: ActionValue | null) {
        if (JSON.stringify(value) !== JSON.stringify(this._value)) {
            this.previousKey = null;
        }
        this._value = value;
    }

    /** The action read from `value`, or null when it cannot be read (it is then kept raw). */
    static load(value: unknown): Action | null {
        if (!isRecord(value) || containsTemplateUse(value)) {
            return null;
        }
        const reference = variableReference(value);
        const scopeKeys = VARIABLE_SCOPES.filter(({ scope }) => value[SCOPE_KEYS[scope]] !== undefined);
        const actionValue = Action.readValue(value.set_value);
        const repeat = value.repeat;
        const repeatReadable = repeat === undefined || typeof repeat === 'boolean' || typeof repeat === 'number';
        if (reference === null || scopeKeys.length !== 1 || actionValue === null || !repeatReadable) {
            return null;
        }
        const action = new Action();
        action.scope = reference.scope;
        action.name = reference.name;
        action.value = actionValue;
        action.previousKey = actionValue.kind === 'set' ? null : Action.readPreviousKey(value.set_value);
        action.repeat = num(repeat) ?? bool(repeat);
        action.extra = unknownKeys(value, [SCOPE_KEYS[reference.scope], 'set_value', 'repeat']);
        action.valueExtra = actionValue.kind !== 'set' && isRecord(value.set_value) ? unknownKeys(value.set_value, VALUE_KEYS) : {};
        return action;
    }

    private static readValue(value: unknown): ActionValue | null {
        if (typeof value === 'boolean' || typeof value === 'number') {
            return { kind: 'set', value };
        }
        // `{add: [...]}` is a calculation to set; `{add: 5}` is the previous name of an operation
        if (isEditableExpression(value)) {
            return { kind: 'set', value: structuredClone(value) as ActionAmount };
        }
        const record = asRecord(value);
        const keys = VALUE_KEYS.filter(key => record[key] !== undefined);
        if (keys.length !== 1) {
            return null;
        }
        const previous = Action.readPreviousKey(value);
        // the previous names take numbers only
        const kept = previous === null && isEditableExpression(record[keys[0]]) ? structuredClone(record[keys[0]]) as ActionAmount : null;
        const amount = num(record[keys[0]]) ?? kept;
        if (amount === null) {
            return null;
        }
        return { kind: previous === null ? keys[0] as ActionOperation : PREVIOUS_KEYS[previous], amount };
    }

    private static readPreviousKey(value: unknown): PreviousKey | null {
        const record = asRecord(value);
        return (Object.keys(PREVIOUS_KEYS) as PreviousKey[]).find(key => record[key] !== undefined) ?? null;
    }

    /** An action needs a name and a value; one without them is not saved. */
    get complete(): boolean {
        return this.name.trim() !== '' && this.value !== null;
    }

    /** The type the action gives its variable. */
    get valueType(): 'boolean' | 'number' | null {
        if (this.value === null) {
            return null;
        }
        return this.value.kind === 'set' && typeof this.value.value === 'boolean' ? 'boolean' : 'number';
    }

    getSnakeParams(): JsonObject {
        const result: JsonObject = { [SCOPE_KEYS[this.scope]]: this.name };
        const value = this.value;
        if (value !== null) {
            result.set_value = value.kind === 'set' ? structuredClone(value.value)
                : withUnknownKeys({ [this.previousKey ?? value.kind]: structuredClone(value.amount) }, this.valueExtra);
        }
        if (this.repeat !== null) {
            result.repeat = this.repeat;
        }
        return withUnknownKeys(result, this.extra);
    }

    clone(): Action {
        return Object.assign(new Action(), this, {
            _value: structuredClone(this.value),
            extra: structuredClone(this.extra),
            valueExtra: structuredClone(this.valueExtra)
        });
    }

    describe(): string {
        const value = this.value;
        const change = value === null ? '?' : value.kind === 'set'
            ? `= ${value.value === true ? 'yes' : value.value === false ? 'no' : words(value.value)}`
            : `${OPERATION_WORDS[value.kind]} ${words(value.amount)}`;
        return `${this.scope} ${this.name} ${change}`;
    }
}

/** An action the editor does not edit (a template use, or a value it cannot read): saved unchanged. */
export class RawAction {
    readonly kind = 'raw';
    constructor(public value: unknown) {}

    getSnakeParams(): unknown {
        return structuredClone(this.value);
    }

    clone(): RawAction {
        return new RawAction(structuredClone(this.value));
    }
}

export type ActionItem = Action | RawAction;

/** `set_conditions`: an ordered list of actions. Empty means none and is left out. */
export class ActionList {
    actions: ActionItem[] = [];
    /** Loaded as one action, not a list: saved the same way while it holds exactly one. */
    private single = false;
    /** Loaded as `[]`: saved that way while it stays empty. */
    private loadedEmpty = false;

    loadConfiguration(configurationObject: unknown): void {
        this.single = !Array.isArray(configurationObject);
        const values = Array.isArray(configurationObject) ? configurationObject : [configurationObject];
        this.actions = values.map(value => Action.load(value) ?? new RawAction(structuredClone(value)));
        this.loadedEmpty = values.length === 0;
    }

    static from(value: unknown): ActionList {
        const list = new ActionList();
        list.loadConfiguration(value);
        return list;
    }

    add(action: ActionItem): void {
        this.actions = [...this.actions, action];
        this.loadedEmpty = false;
    }

    remove(action: ActionItem): void {
        this.actions = this.actions.filter(a => a !== action);
    }

    /** One action or a list, leaving out incomplete actions; null when nothing is left. */
    getSnakeParams(): unknown {
        const values = this.actions
            .filter(action => action.kind === 'raw' || action.complete)
            .map(action => action.getSnakeParams());
        if (values.length === 0) {
            return this.loadedEmpty && this.actions.length === 0 ? [] : null;
        }
        return this.single && values.length === 1 ? values[0] : values;
    }

    clone(): ActionList {
        return Object.assign(new ActionList(), {
            actions: this.actions.map(action => action.clone()), single: this.single, loadedEmpty: this.loadedEmpty
        });
    }
}

/** True when the value is something the game reads as actions (an object or a list); else it is kept raw. */
export function isActionListValue(value: unknown): boolean {
    return Array.isArray(value) || isRecord(value);
}

const EVENT_OWNED_KEYS = ['set_conditions'];

/** A map event, `on_start` or `on_finish`: its actions, plus the keys the editor does not model. */
export class MapEvent {
    actions: ActionList | null = null;
    extra: JsonObject = {};
    /** `set_conditions` kept as loaded (a template use or a value the game does not read). */
    templatedActions: unknown = undefined;

    loadConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject);
        this.extra = unknownKeys(c, EVENT_OWNED_KEYS);
        this.actions = null;
        this.templatedActions = undefined;
        if (c.set_conditions === undefined) {
            return;
        }
        if (isActionListValue(c.set_conditions) && !isTemplateUse(c.set_conditions)) {
            this.actions = ActionList.from(c.set_conditions);
        } else {
            this.templatedActions = structuredClone(c.set_conditions);
        }
    }

    /** The event, or null when it holds nothing (it is then left out). */
    getSnakeParams(): JsonObject | null {
        const result: JsonObject = {};
        const actions = this.templatedActions !== undefined ? structuredClone(this.templatedActions) : this.actions?.getSnakeParams() ?? null;
        if (actions !== null) {
            result.set_conditions = actions;
        }
        const event = withUnknownKeys(result, this.extra);
        return hasKeys(event) ? event : null;
    }
}
