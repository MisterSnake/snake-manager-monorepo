import { JsonObject, isRecord, isTemplateUse, unknownKeys, withUnknownKeys } from '../utils';
import { SCOPE_KEYS, VariableScope, variableReference } from './action';
import { engineVariable, engineVariableName } from './engineVariables';
import { SCOPE_WORDS, rawSummary, scopeKeyCount, variableParams } from './expressionParts';

// The numbers of conditions and numeric fields, as trees. Each node is edited in place: changing its kind keeps its
// terms where the new kind accepts them. A node the editor cannot read (an unknown operator, a template use) is kept
// raw and saved unchanged; keys a node does not model stay in `extra`.

function asList(value: unknown): unknown[] | null {
    return Array.isArray(value) ? (value as unknown[]) : null;
}

export type NumericKind = 'number' | 'variable' | 'engine' | 'add' | 'multiply' | 'minus' | 'raw';

/** The kinds a selector offers: values first, then the arithmetic operations, in alphabetical order (a separator goes between). */
export const NUMERIC_KINDS: readonly { kind: Exclude<NumericKind, 'raw'>; label: string; operation?: true }[] = [
    { kind: 'number', label: 'Number' },
    { kind: 'variable', label: 'Variable' },
    { kind: 'engine', label: 'Game value' },
    { kind: 'minus', label: 'Negative', operation: true },
    { kind: 'multiply', label: 'Product', operation: true },
    { kind: 'add', label: 'Sum', operation: true }
];

/** The arithmetic operations, alphabetically. */
export const OPERATIONS = NUMERIC_KINDS.filter(option => option.operation === true);

/**
 * A number: a constant, a variable's value, an engine variable (`"{{name}}"`), a sum, a product or a negative
 * (`{minus: n}`).
 */
export class NumericExpression {
    kind: NumericKind = 'number';
    value = 0;
    scope: VariableScope = 'global';
    /** The variable's name: the author's (`variable`) or the engine's (`engine`). */
    name = '';
    /** The terms of a sum or a product; a negative holds one. */
    terms: NumericExpression[] = [];
    extra: JsonObject = {};
    /** The value of a raw node, saved unchanged; of an engine variable, the text it was loaded with. */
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
        const engine = engineVariableName(value);
        if (engine !== null) {
            return Object.assign(node, { kind: 'engine', name: engine, raw: value });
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

    static engine(name: string): NumericExpression {
        return Object.assign(new NumericExpression(), { kind: 'engine', name });
    }

    /** True for a number or a variable: what a calculation takes as its first term. */
    private get isLeaf(): boolean {
        return this.kind === 'number' || this.kind === 'variable' || this.kind === 'engine';
    }

    /**
     * Changes the kind in place, keeping the terms where the new kind holds them; a number or a variable becomes the
     * first term of a new calculation.
     */
    setKind(kind: Exclude<NumericKind, 'raw'>): void {
        if (kind === this.kind) {
            return;
        }
        const terms = this.kind === 'raw' ? [] : this.isLeaf ? [this.clone()] : this.terms;
        if (kind === 'add' || kind === 'multiply') {
            const neutral = kind === 'add' ? 0 : 1;
            this.terms = this.isLeaf ? [...terms, NumericExpression.number(neutral)]
                : terms.length > 0 ? terms : [NumericExpression.number(), NumericExpression.number()];
        } else if (kind === 'minus') {
            this.terms = [terms[0] ?? NumericExpression.number()];
        } else {
            this.terms = [];
        }
        // the author's variables and the engine's do not share names
        if (kind === 'variable' || kind === 'engine') {
            this.name = '';
        }
        this.kind = kind;
        this.raw = null;
    }

    /** Problems that keep the condition from being saved. */
    get invalid(): boolean {
        switch (this.kind) {
            case 'variable': case 'engine': return this.name.trim() === '';
            case 'add': case 'multiply': return this.terms.length === 0 || this.terms.some(term => term.invalid);
            case 'minus': return this.terms.length !== 1 || this.terms[0].invalid;
            default: return false;
        }
    }

    getSnakeParams(): unknown {
        switch (this.kind) {
            case 'number': return this.value;
            case 'variable': return variableParams(this.scope, this.name.trim(), this.extra);
            case 'engine': return engineVariableName(this.raw) === this.name ? this.raw : `{{${this.name}}}`;
            case 'add': case 'multiply': return withUnknownKeys({ [this.kind]: this.terms.map(term => term.getSnakeParams()) }, this.extra);
            case 'minus': return withUnknownKeys({ minus: this.terms[0]?.getSnakeParams() ?? 0 }, this.extra);
            case 'raw': return structuredClone(this.raw);
        }
    }

    describe(): string {
        switch (this.kind) {
            case 'number': return String(this.value);
            case 'variable': return `${SCOPE_WORDS[this.scope]} ${this.name}`;
            case 'engine': return engineVariable(this.name)?.label ?? `{{${this.name}}}`;
            case 'add': return this.terms.map(term => term.describeIn('add')).join(' + ');
            case 'multiply': return this.terms.map(term => term.describeIn('multiply')).join(' × ');
            case 'minus': return `-${this.terms[0]?.describeIn('minus') ?? '0'}`;
            case 'raw': return rawSummary(this.raw);
        }
    }

    private describeIn(parent: 'add' | 'multiply' | 'minus'): string {
        const needsParentheses = (this.kind === 'add' && parent !== 'add') || (this.kind === 'multiply' && parent === 'minus')
            || ((this.kind === 'variable' || this.kind === 'engine') && parent === 'minus');
        return needsParentheses ? `(${this.describe()})` : this.describe();
    }

    clone(): NumericExpression {
        return Object.assign(new NumericExpression(), this, {
            terms: this.terms.map(term => term.clone()), extra: structuredClone(this.extra), raw: structuredClone(this.raw)
        });
    }
}
