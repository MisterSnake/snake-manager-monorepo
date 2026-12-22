import { engineVariableName } from './engineVariables';
import { JsonObject, asRecord, isRecord, isTemplateUse, unknownKeys, withUnknownKeys } from '../utils';
import { SCOPE_KEYS, VariableScope, variableReference } from './action';
import { SCOPE_WORDS, rawSummary, scopeKeyCount, variableParams } from './expressionParts';
import { NumericExpression } from './numericExpression';

// The boolean conditions of an item (`fruit_list[i].conditions`), as trees over the numbers of `numericExpression.ts`.
// Each node is edited in place: changing its kind keeps its children where the new kind accepts them. A node the editor
// cannot read (an unknown operator, a template use) is kept raw and saved unchanged; keys a node does not model stay in
// `extra`.

export type ConditionKind =
    'always' | 'never' | 'mobile' | 'variable' | 'is_not_true' | 'and' | 'or' | 'secuency' | 'compare_equal' | 'verify_range' | 'raw';

export const CONDITION_KINDS: readonly { kind: Exclude<ConditionKind, 'raw'>; label: string }[] = [
    { kind: 'always', label: 'Always' },
    { kind: 'never', label: 'Never' },
    { kind: 'mobile', label: 'On mobile' },
    { kind: 'variable', label: 'A variable is true' },
    { kind: 'is_not_true', label: 'Not' },
    { kind: 'and', label: 'All of' },
    { kind: 'or', label: 'Any of' },
    { kind: 'secuency', label: 'All of, in order' },
    { kind: 'compare_equal', label: 'Numbers are equal' },
    { kind: 'verify_range', label: 'Number within a range' }
];

/**
 * The kinds the condition of an "If" can be: what the game can decide when it reads the field (no author's variables,
 * play values or sequences). The condition editor offers only these in its `restricted` mode.
 */
export const RESTRICTED_CONDITION_KINDS: readonly ConditionKind[] =
    ['always', 'never', 'mobile', 'is_not_true', 'and', 'or', 'compare_equal', 'verify_range'];

const LIST_KINDS: readonly ConditionKind[] = ['and', 'or', 'secuency'];
const NOT_KINDS: readonly ConditionKind[] = ['is_not_true'];
const OPERATORS = ['is_not_true', 'and', 'or', 'secuency', 'compare_equal', 'verify_range'] as const;

/** The engine's yes/no variable that is a condition of its own. */
const MOBILE = 'game_is_mobile';

/** A boolean condition: `true`/`false`, "on mobile", a variable, or an operator over other conditions or numbers. */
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
    /** The bounds of `verify_range`; null: none. */
    min: NumericExpression | null = null;
    max: NumericExpression | null = null;
    /** Keys of the node the editor does not model. */
    extra: JsonObject = {};
    /** Keys of the `verify_range` object the editor does not model. */
    rangeExtra: JsonObject = {};
    /** The value of a raw node, saved unchanged; of "on mobile", the text it was loaded with. */
    raw: unknown = null;

    static of(kind: Exclude<ConditionKind, 'raw'>, restricted = false): Condition {
        const condition = new Condition();
        condition.setKind(kind, restricted);
        return condition;
    }

    static load(value: unknown): Condition {
        const node = new Condition();
        if (typeof value === 'boolean') {
            node.kind = value ? 'always' : 'never';
            return node;
        }
        if (engineVariableName(value) === MOBILE) {
            return Object.assign(node, { kind: 'mobile', raw: value });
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
        const min = range.min === undefined ? null : NumericExpression.load(range.min);
        const max = range.max === undefined ? null : NumericExpression.load(range.max);
        if (!isRecord(operand) || isTemplateUse(operand) || range.value === undefined || min?.kind === 'raw' || max?.kind === 'raw') {
            return false;
        }
        const values = Array.isArray(range.value) ? range.value : [range.value];
        Object.assign(this, {
            kind: 'verify_range', valueIsList: Array.isArray(range.value), min, max,
            numbers: values.map(item => NumericExpression.load(item)), rangeExtra: unknownKeys(range, ['value', 'min', 'max'])
        });
        return true;
    }

    /** True when the game accepts this condition as the one of an "If" (see `RESTRICTED_CONDITION_KINDS`). */
    get acceptedByIf(): boolean {
        const numbers = [...this.numbers, ...(this.min === null ? [] : [this.min]), ...(this.max === null ? [] : [this.max])];
        return RESTRICTED_CONDITION_KINDS.includes(this.kind) && this.children.every(child => child.acceptedByIf)
            && numbers.every(number => number.knownWhenRead);
    }

    /** True for the kinds that hold conditions (`and`, `or`, `secuency`). */
    get holdsList(): boolean {
        return LIST_KINDS.includes(this.kind);
    }

    /**
     * Changes the kind in place, keeping the children (or numbers) where the new kind accepts them. `restricted` (the
     * condition of an "If") starts new nodes with what that condition accepts: no author's variables.
     */
    setKind(kind: Exclude<ConditionKind, 'raw'>, restricted = false): void {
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
            this.children = [children[0] ?? Condition.of(restricted ? 'always' : 'variable', restricted)];
        } else if (kind === 'compare_equal') {
            this.numbers = numbers.length >= 2 ? numbers : [...numbers, ...[NumericExpression.number(), NumericExpression.number()].slice(numbers.length)];
        } else if (kind === 'verify_range') {
            this.numbers = numbers.length > 0 ? numbers : [restricted ? NumericExpression.number() : Object.assign(new NumericExpression(), { kind: 'variable' })];
            this.valueIsList = this.numbers.length > 1;
        }
        if (kind === 'always' || kind === 'never' || kind === 'mobile') {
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
            case 'verify_range': return (this.min === null && this.max === null) || this.numbers.length === 0 || this.numbers.some(number => number.invalid)
                || (this.min?.invalid ?? false) || (this.max?.invalid ?? false);
            case 'compare_equal': return this.numbers.some(number => number.invalid);
            default: return this.children.some(child => child.invalid);
        }
    }

    getSnakeParams(): unknown {
        switch (this.kind) {
            case 'always': return true;
            case 'never': return false;
            case 'mobile': return engineVariableName(this.raw) === MOBILE ? this.raw : `{{${MOBILE}}}`;
            case 'variable': return variableParams(this.scope, this.name.trim(), this.extra);
            case 'is_not_true': return withUnknownKeys({ [this.kind]: this.children[0]?.getSnakeParams() ?? true }, this.extra);
            case 'and': case 'or': case 'secuency':
                return withUnknownKeys({ [this.kind]: this.children.map(child => child.getSnakeParams()) }, this.extra);
            case 'compare_equal': return withUnknownKeys({ compare_equal: this.numbers.map(number => number.getSnakeParams()) }, this.extra);
            case 'verify_range': {
                const values = this.numbers.map(number => number.getSnakeParams());
                const range: JsonObject = { value: this.valueIsList || values.length !== 1 ? values : values[0] };
                if (this.min !== null) {
                    range.min = this.min.getSnakeParams();
                }
                if (this.max !== null) {
                    range.max = this.max.getSnakeParams();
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
            case 'mobile': return 'on mobile';
            case 'variable': return `${SCOPE_WORDS[this.scope]} ${this.name}`;
            case 'is_not_true': return `not ${this.children[0]?.describeInside() ?? ''}`;
            case 'and': case 'or':
                return this.children.length === 0 ? (this.kind === 'and' ? 'always' : 'never')
                    : this.children.map(child => child.describeInside()).join(` ${this.kind} `);
            case 'secuency': return `in order: ${this.children.map(child => child.describeInside()).join(', then ')}`;
            case 'compare_equal': return this.numbers.map(number => number.describe()).join(' = ');
            case 'verify_range': {
                const value = this.numbers.length === 1 ? this.numbers[0].describe() : `each of ${this.numbers.map(number => number.describe()).join(', ')}`;
                const min = this.min?.describe() ?? null;
                const max = this.max?.describe() ?? null;
                if (min !== null && max !== null) {
                    return `${value} between ${min} and ${max}`;
                }
                return min !== null ? `${value} ≥ ${min}` : max !== null ? `${value} ≤ ${max}` : `${value} (no range)`;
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
            min: this.min?.clone() ?? null, max: this.max?.clone() ?? null,
            extra: structuredClone(this.extra), rangeExtra: structuredClone(this.rangeExtra), raw: structuredClone(this.raw)
        });
    }
}
