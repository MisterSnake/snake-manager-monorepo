import { JsonObject, asRecord, isRecord, isTemplateUse, num, unknownKeys, withUnknownKeys } from '../utils';
import { SCOPE_KEYS, VARIABLE_SCOPES, VariableScope, variableReference } from './action';

// The boolean conditions of an item (`fruit_list[i].conditions`) and the numbers they compare, as trees. Each node is
// edited in place: changing its kind keeps its children where the new kind accepts them. A node the editor cannot read
// (an unknown operator, a template use) is kept raw and saved unchanged; keys a node does not model stay in `extra`.

const SCOPE_WORDS: Readonly<Record<VariableScope, string>> = { global: 'game', map: 'map', life: 'life' };

function scopeKeyCount(value: JsonObject): number {
    return VARIABLE_SCOPES.filter(({ scope }) => value[SCOPE_KEYS[scope]] !== undefined).length;
}

function variableParams(scope: VariableScope, name: string, extra: JsonObject): JsonObject {
    return withUnknownKeys({ [SCOPE_KEYS[scope]]: name }, extra);
}

function asList(value: unknown): unknown[] | null {
    return Array.isArray(value) ? (value as unknown[]) : null;
}

function rawSummary(raw: unknown): string {
    return isTemplateUse(raw) ? `template "${String(asRecord(raw).template)}"` : 'a custom value';
}

export type NumericKind = 'number' | 'variable' | 'add' | 'multiply' | 'minus' | 'raw';

export const NUMERIC_KINDS: readonly { kind: Exclude<NumericKind, 'raw'>; label: string }[] = [
    { kind: 'number', label: 'Number' },
    { kind: 'variable', label: 'Variable' },
    { kind: 'add', label: 'Sum' },
    { kind: 'multiply', label: 'Product' },
    { kind: 'minus', label: 'Negative' }
];

/** A number: a constant, a variable's value, a sum, a product or a negative (`{minus: n}`). */
export class NumericExpression {
    kind: NumericKind = 'number';
    value = 0;
    scope: VariableScope = 'global';
    name = '';
    /** The terms of a sum or a product; a negative holds one. */
    terms: NumericExpression[] = [];
    extra: JsonObject = {};
    /** The value of a raw node, saved unchanged. */
    raw: unknown = null;

    static number(value = 0): NumericExpression {
        return Object.assign(new NumericExpression(), { value });
    }

    static load(value: unknown): NumericExpression {
        const node = new NumericExpression();
        if (typeof value === 'number') {
            node.value = value;
            return node;
        }
        if (isRecord(value) && !isTemplateUse(value)) {
            const operators = ['add', 'multiply', 'minus'].filter(key => value[key] !== undefined);
            const reference = variableReference(value);
            const count = scopeKeyCount(value);
            if (operators.length === 0 && reference !== null && count === 1) {
                return Object.assign(node, { kind: 'variable', scope: reference.scope, name: reference.name, extra: unknownKeys(value, [SCOPE_KEYS[reference.scope]]) });
            }
            const operator = operators[0];
            if (operators.length === 1 && count === 0) {
                const operand = value[operator];
                const list = asList(operand);
                if (operator === 'minus' && list === null) {
                    return Object.assign(node, { kind: 'minus', terms: [NumericExpression.load(operand)], extra: unknownKeys(value, ['minus']) });
                }
                if (operator !== 'minus' && list !== null) {
                    return Object.assign(node, { kind: operator, terms: list.map(term => NumericExpression.load(term)), extra: unknownKeys(value, [operator]) });
                }
            }
        }
        return Object.assign(node, { kind: 'raw', raw: structuredClone(value) });
    }

    /** Changes the kind in place, keeping the terms where the new kind holds them. */
    setKind(kind: Exclude<NumericKind, 'raw'>): void {
        if (kind === this.kind) {
            return;
        }
        const terms = this.kind === 'raw' ? [] : this.terms;
        if (kind === 'add' || kind === 'multiply') {
            this.terms = terms.length > 0 ? terms : [NumericExpression.number(), NumericExpression.number()];
        } else if (kind === 'minus') {
            this.terms = [terms[0] ?? NumericExpression.number()];
        } else {
            this.terms = [];
        }
        this.kind = kind;
        this.raw = null;
    }

    /** Problems that keep the condition from being saved. */
    get invalid(): boolean {
        switch (this.kind) {
            case 'variable': return this.name.trim() === '';
            case 'add': case 'multiply': return this.terms.length === 0 || this.terms.some(term => term.invalid);
            case 'minus': return this.terms.length !== 1 || this.terms[0].invalid;
            default: return false;
        }
    }

    getSnakeParams(): unknown {
        switch (this.kind) {
            case 'number': return this.value;
            case 'variable': return variableParams(this.scope, this.name.trim(), this.extra);
            case 'add': case 'multiply': return withUnknownKeys({ [this.kind]: this.terms.map(term => term.getSnakeParams()) }, this.extra);
            case 'minus': return withUnknownKeys({ minus: this.terms[0]?.getSnakeParams() ?? 0 }, this.extra);
            case 'raw': return structuredClone(this.raw);
        }
    }

    describe(): string {
        switch (this.kind) {
            case 'number': return String(this.value);
            case 'variable': return `${SCOPE_WORDS[this.scope]} ${this.name}`;
            case 'add': return this.terms.map(term => term.describeIn('add')).join(' + ');
            case 'multiply': return this.terms.map(term => term.describeIn('multiply')).join(' × ');
            case 'minus': return `-${this.terms[0]?.describeIn('minus') ?? '0'}`;
            case 'raw': return rawSummary(this.raw);
        }
    }

    private describeIn(parent: 'add' | 'multiply' | 'minus'): string {
        const needsParentheses = (this.kind === 'add' && parent !== 'add') || (this.kind === 'multiply' && parent === 'minus')
            || (this.kind === 'variable' && parent === 'minus');
        return needsParentheses ? `(${this.describe()})` : this.describe();
    }

    clone(): NumericExpression {
        return Object.assign(new NumericExpression(), this, {
            terms: this.terms.map(term => term.clone()), extra: structuredClone(this.extra), raw: structuredClone(this.raw)
        });
    }
}

export type ConditionKind =
    'always' | 'never' | 'variable' | 'is_not_true' | 'and' | 'or' | 'secuency' | 'compare_equal' | 'verify_range' | 'raw';

export const CONDITION_KINDS: readonly { kind: Exclude<ConditionKind, 'raw'>; label: string }[] = [
    { kind: 'always', label: 'Always' },
    { kind: 'never', label: 'Never' },
    { kind: 'variable', label: 'A variable is true' },
    { kind: 'is_not_true', label: 'Not' },
    { kind: 'and', label: 'All of' },
    { kind: 'or', label: 'Any of' },
    { kind: 'secuency', label: 'All of, in order' },
    { kind: 'compare_equal', label: 'Numbers are equal' },
    { kind: 'verify_range', label: 'Number within a range' }
];

const LIST_KINDS: readonly ConditionKind[] = ['and', 'or', 'secuency'];
const NOT_KINDS: readonly ConditionKind[] = ['is_not_true'];
const OPERATORS = ['is_not_true', 'and', 'or', 'secuency', 'compare_equal', 'verify_range'] as const;

/** A boolean condition: `true`/`false`, a variable, or an operator over other conditions or numbers. */
export class Condition {
    kind: ConditionKind = 'always';
    scope: VariableScope = 'global';
    name = '';
    /** The conditions of `and`, `or` and `secuency`; `is_not_true` holds one. */
    children: Condition[] = [];
    /** The numbers of `compare_equal`, or the value(s) of `verify_range`. */
    numbers: NumericExpression[] = [];
    /** True when `verify_range` checks a list of values (each must be within the range). */
    valueIsList = false;
    min: number | null = null;
    max: number | null = null;
    /** Keys of the node the editor does not model. */
    extra: JsonObject = {};
    /** Keys of the `verify_range` object the editor does not model. */
    rangeExtra: JsonObject = {};
    /** The value of a raw node, saved unchanged. */
    raw: unknown = null;

    static of(kind: Exclude<ConditionKind, 'raw'>): Condition {
        const condition = new Condition();
        condition.setKind(kind);
        return condition;
    }

    static load(value: unknown): Condition {
        const node = new Condition();
        if (typeof value === 'boolean') {
            node.kind = value ? 'always' : 'never';
            return node;
        }
        if (isRecord(value) && !isTemplateUse(value) && node.read(value)) {
            return node;
        }
        return Object.assign(new Condition(), { kind: 'raw', raw: structuredClone(value) });
    }

    /** Reads an object node; false when it cannot be read. */
    private read(value: JsonObject): boolean {
        const operators = OPERATORS.filter(key => value[key] !== undefined);
        const reference = variableReference(value);
        const count = scopeKeyCount(value);
        if (operators.length === 0) {
            if (reference === null || count !== 1) {
                return false;
            }
            Object.assign(this, { kind: 'variable', scope: reference.scope, name: reference.name, extra: unknownKeys(value, [SCOPE_KEYS[reference.scope]]) });
            return true;
        }
        const operator = operators[0];
        if (operators.length !== 1 || count !== 0) {
            return false;
        }
        const operand = value[operator];
        this.extra = unknownKeys(value, [operator]);
        if (NOT_KINDS.includes(operator)) {
            Object.assign(this, { kind: operator, children: [Condition.load(operand)] });
            return true;
        }
        if (LIST_KINDS.includes(operator) || operator === 'compare_equal') {
            if (!Array.isArray(operand)) {
                return false;
            }
            if (operator === 'compare_equal') {
                Object.assign(this, { kind: operator, numbers: operand.map(item => NumericExpression.load(item)) });
            } else {
                Object.assign(this, { kind: operator, children: operand.map(item => Condition.load(item)) });
            }
            return true;
        }
        // verify_range
        const range = asRecord(operand);
        const min = range.min === undefined ? null : num(range.min);
        const max = range.max === undefined ? null : num(range.max);
        if (!isRecord(operand) || isTemplateUse(operand) || range.value === undefined || (range.min !== undefined && min === null)
            || (range.max !== undefined && max === null)) {
            return false;
        }
        const values = Array.isArray(range.value) ? range.value : [range.value];
        Object.assign(this, {
            kind: 'verify_range', valueIsList: Array.isArray(range.value), min, max,
            numbers: values.map(item => NumericExpression.load(item)), rangeExtra: unknownKeys(range, ['value', 'min', 'max'])
        });
        return true;
    }

    /** True for the kinds that hold conditions (`and`, `or`, `secuency`). */
    get holdsList(): boolean {
        return LIST_KINDS.includes(this.kind);
    }

    /** Changes the kind in place, keeping the children (or numbers) where the new kind accepts them. */
    setKind(kind: Exclude<ConditionKind, 'raw'>): void {
        if (kind === this.kind) {
            return;
        }
        const children = this.kind === 'raw' ? [] : this.children;
        const numbers = this.kind === 'raw' ? [] : this.numbers;
        this.children = [];
        this.numbers = [];
        if (LIST_KINDS.includes(kind)) {
            this.children = children;
        } else if (NOT_KINDS.includes(kind)) {
            this.children = [children[0] ?? Condition.of('variable')];
        } else if (kind === 'compare_equal') {
            this.numbers = numbers.length >= 2 ? numbers : [...numbers, ...[NumericExpression.number(), NumericExpression.number()].slice(numbers.length)];
        } else if (kind === 'verify_range') {
            this.numbers = numbers.length > 0 ? numbers : [Object.assign(new NumericExpression(), { kind: 'variable' })];
            this.valueIsList = this.numbers.length > 1;
        }
        if (kind === 'always' || kind === 'never') {
            this.extra = {};
        }
        this.kind = kind;
        this.raw = null;
    }

    add(condition: Condition): void {
        this.children = [...this.children, condition];
    }

    addNumber(number: NumericExpression): void {
        this.numbers = [...this.numbers, number];
    }

    /** True when a range has no bound, a variable has no name, or a node below has a problem. */
    get invalid(): boolean {
        switch (this.kind) {
            case 'variable': return this.name.trim() === '';
            case 'verify_range': return (this.min === null && this.max === null) || this.numbers.length === 0 || this.numbers.some(number => number.invalid);
            case 'compare_equal': return this.numbers.some(number => number.invalid);
            default: return this.children.some(child => child.invalid);
        }
    }

    getSnakeParams(): unknown {
        switch (this.kind) {
            case 'always': return true;
            case 'never': return false;
            case 'variable': return variableParams(this.scope, this.name.trim(), this.extra);
            case 'is_not_true': return withUnknownKeys({ [this.kind]: this.children[0]?.getSnakeParams() ?? true }, this.extra);
            case 'and': case 'or': case 'secuency':
                return withUnknownKeys({ [this.kind]: this.children.map(child => child.getSnakeParams()) }, this.extra);
            case 'compare_equal': return withUnknownKeys({ compare_equal: this.numbers.map(number => number.getSnakeParams()) }, this.extra);
            case 'verify_range': {
                const values = this.numbers.map(number => number.getSnakeParams());
                const range: JsonObject = { value: this.valueIsList || values.length !== 1 ? values : values[0] };
                if (this.min !== null) {
                    range.min = this.min;
                }
                if (this.max !== null) {
                    range.max = this.max;
                }
                return withUnknownKeys({ verify_range: withUnknownKeys(range, this.rangeExtra) }, this.extra);
            }
            case 'raw': return structuredClone(this.raw);
        }
    }

    /** A one-line summary in plain words, such as "map keys ≥ 3 and not life hurt". */
    describe(): string {
        switch (this.kind) {
            case 'always': return 'always';
            case 'never': return 'never';
            case 'variable': return `${SCOPE_WORDS[this.scope]} ${this.name}`;
            case 'is_not_true': return `not ${this.children[0]?.describeInside() ?? ''}`;
            case 'and': case 'or':
                return this.children.length === 0 ? (this.kind === 'and' ? 'always' : 'never')
                    : this.children.map(child => child.describeInside()).join(` ${this.kind} `);
            case 'secuency': return `in order: ${this.children.map(child => child.describeInside()).join(', then ')}`;
            case 'compare_equal': return this.numbers.map(number => number.describe()).join(' = ');
            case 'verify_range': {
                const value = this.numbers.length === 1 ? this.numbers[0].describe() : `each of ${this.numbers.map(number => number.describe()).join(', ')}`;
                if (this.min !== null && this.max !== null) {
                    return `${value} between ${this.min} and ${this.max}`;
                }
                return this.min !== null ? `${value} ≥ ${this.min}` : this.max !== null ? `${value} ≤ ${this.max}` : `${value} (no range)`;
            }
            case 'raw': return rawSummary(this.raw);
        }
    }

    /** The summary as a part of another one: lists of more than one condition go in parentheses. */
    private describeInside(): string {
        return this.holdsList && this.children.length > 1 ? `(${this.describe()})` : this.describe();
    }

    clone(): Condition {
        return Object.assign(new Condition(), this, {
            children: this.children.map(child => child.clone()), numbers: this.numbers.map(number => number.clone()),
            extra: structuredClone(this.extra), rangeExtra: structuredClone(this.rangeExtra), raw: structuredClone(this.raw)
        });
    }
}
