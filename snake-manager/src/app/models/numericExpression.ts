import { JsonObject, isRecord, isTemplateUse, unknownKeys, withUnknownKeys } from '../utils';
import { SCOPE_KEYS, VariableScope, variableReference } from './action';
import { engineVariable, engineVariableName } from './engineVariables';
import { Condition } from './condition';
import { SCOPE_WORDS, rawSummary, scopeKeyCount, variableParams } from './expressionParts';

// The numbers of conditions and numeric fields, as trees. Each node is edited in place: changing its kind keeps its
// terms where the new kind accepts them. A node the editor cannot read (an unknown operator, a template use) is kept
// raw and saved unchanged; keys a node does not model stay in `extra`.

function asList(value: unknown): unknown[] | null {
    return Array.isArray(value) ? (value as unknown[]) : null;
}

export type OperationKind = 'add' | 'multiply' | 'minus' | 'lowest' | 'highest' | 'clamp' | 'map_range' | 'round' | 'floor' | 'ceil'
    | 'abs' | 'mod' | 'pow' | 'if';
export type NumericKind = 'number' | 'variable' | 'engine' | OperationKind | 'raw';
/** The groups of a selector, in the order they are shown (a separator goes between them). */
export type NumericGroup = 'value' | 'arithmetic' | 'limits' | 'rounding' | 'conditional';

export const NUMERIC_KINDS: readonly { kind: Exclude<NumericKind, 'raw'>; label: string; group: NumericGroup; operation?: true }[] = [
    { kind: 'number', label: 'Number', group: 'value' },
    { kind: 'variable', label: 'Variable', group: 'value' },
    { kind: 'engine', label: 'Game value', group: 'value' },
    { kind: 'minus', label: 'Negative', group: 'arithmetic', operation: true },
    { kind: 'multiply', label: 'Product', group: 'arithmetic', operation: true },
    { kind: 'add', label: 'Sum', group: 'arithmetic', operation: true },
    { kind: 'abs', label: 'Absolute value', group: 'arithmetic', operation: true },
    { kind: 'mod', label: 'Remainder', group: 'arithmetic', operation: true },
    { kind: 'pow', label: 'Power', group: 'arithmetic', operation: true },
    { kind: 'lowest', label: 'Smallest of', group: 'limits', operation: true },
    { kind: 'highest', label: 'Largest of', group: 'limits', operation: true },
    { kind: 'clamp', label: 'Kept between', group: 'limits', operation: true },
    { kind: 'map_range', label: 'Rescaled', group: 'limits', operation: true },
    { kind: 'round', label: 'Rounded', group: 'rounding', operation: true },
    { kind: 'floor', label: 'Rounded down', group: 'rounding', operation: true },
    { kind: 'ceil', label: 'Rounded up', group: 'rounding', operation: true },
    { kind: 'if', label: 'If', group: 'conditional', operation: true }
];

/** The operations, in the order a selector shows them. */
export const OPERATIONS = NUMERIC_KINDS.filter(option => option.operation === true);

/**
 * How an operation holds its terms. `list`: any number of terms (at least `min`); `one`: a single term; `fixed`: one
 * term per label. `defaults` are the numbers a new slot starts with.
 */
export interface OperationSlots {
    shape: 'list' | 'one' | 'fixed';
    min: number;
    labels: readonly string[];
    defaults: readonly number[];
}

export const OPERATION_SLOTS: Readonly<Record<OperationKind, OperationSlots>> = {
    add: { shape: 'list', min: 1, labels: [], defaults: [0] },
    multiply: { shape: 'list', min: 1, labels: [], defaults: [1] },
    lowest: { shape: 'list', min: 2, labels: [], defaults: [0] },
    highest: { shape: 'list', min: 2, labels: [], defaults: [0] },
    minus: { shape: 'one', min: 1, labels: ['Value'], defaults: [0] },
    round: { shape: 'one', min: 1, labels: ['Value'], defaults: [0] },
    floor: { shape: 'one', min: 1, labels: ['Value'], defaults: [0] },
    ceil: { shape: 'one', min: 1, labels: ['Value'], defaults: [0] },
    abs: { shape: 'one', min: 1, labels: ['Value'], defaults: [0] },
    clamp: { shape: 'fixed', min: 3, labels: ['Value', 'Minimum', 'Maximum'], defaults: [0, 0, 10] },
    map_range: { shape: 'fixed', min: 5, labels: ['Value', 'From', 'Until', 'To', 'Until'], defaults: [0, 0, 10, 0, 10] },
    mod: { shape: 'fixed', min: 2, labels: ['Value', 'Divisor'], defaults: [0, 1] },
    pow: { shape: 'fixed', min: 2, labels: ['Base', 'Exponent'], defaults: [0, 2] },
    if: { shape: 'fixed', min: 2, labels: ['Then', 'Otherwise'], defaults: [0, 0] }
};

/** The keys of an operation's object, in the order its terms are held (the lists of `map_range` take two terms each). */
const OBJECT_KEYS: Readonly<Partial<Record<OperationKind, readonly string[]>>> = {
    clamp: ['value', 'min', 'max'], map_range: ['value', 'from', 'to'], mod: ['value', 'divisor'], pow: ['base', 'exponent'],
    if: ['when', 'then', 'else']
};

const OPERATION_KEYS = Object.keys(OPERATION_SLOTS) as OperationKind[];

function isOperation(kind: NumericKind): kind is OperationKind {
    return kind in OPERATION_SLOTS;
}

/** The terms of an operation's object as a flat list, or null when the object does not have the operation's shape. */
function readObjectTerms(kind: OperationKind, operand: unknown): { terms: unknown[]; extra: JsonObject; when?: unknown } | null {
    const keys = OBJECT_KEYS[kind];
    if (keys === undefined || !isRecord(operand) || isTemplateUse(operand) || keys.some(key => operand[key] === undefined)) {
        return null;
    }
    if (kind === 'map_range') {
        const from = asList(operand['from']);
        const to = asList(operand['to']);
        return from?.length === 2 && to?.length === 2
            ? { terms: [operand['value'], ...from, ...to], extra: unknownKeys(operand, keys) } : null;
    }
    if (kind === 'if') {
        return { terms: [operand['then'], operand['else']], extra: unknownKeys(operand, keys), when: operand['when'] };
    }
    return { terms: keys.map(key => operand[key]), extra: unknownKeys(operand, keys) };
}

/**
 * A number: a constant, a variable's value, an engine variable (`"{{name}}"`) or a calculation: a sum, a product, a
 * negative (`{minus: n}`) or any other operation of `OPERATION_SLOTS`.
 */
export class NumericExpression {
    kind: NumericKind = 'number';
    value = 0;
    scope: VariableScope = 'global';
    /** The variable's name: the author's (`variable`) or the engine's (`engine`). */
    name = '';
    /** The terms of an operation, in the order of its slots (`OPERATION_SLOTS`). */
    terms: NumericExpression[] = [];
    /** The condition of an `if`. */
    when: Condition | null = null;
    extra: JsonObject = {};
    /** The keys of an operation's object the editor does not model (`clamp: {…}`). */
    operandExtra: JsonObject = {};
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
            const operators = OPERATION_KEYS.filter(key => value[key] !== undefined);
            const reference = variableReference(value);
            const count = scopeKeyCount(value);
            if (operators.length === 0 && reference !== null && count === 1) {
                return Object.assign(node, { kind: 'variable', scope: reference.scope, name: reference.name, extra: unknownKeys(value, [SCOPE_KEYS[reference.scope]]) });
            }
            if (operators.length === 1 && count === 0 && node.readOperation(operators[0], value)) {
                return node;
            }
        }
        return Object.assign(new NumericExpression(), { kind: 'raw', raw: structuredClone(value) });
    }

    /** Reads an operation node; false when its shape is not the engine's. */
    private readOperation(kind: OperationKind, value: JsonObject): boolean {
        const operand = value[kind];
        const slots = OPERATION_SLOTS[kind];
        let terms: unknown[];
        let operandExtra: JsonObject = {};
        let when: Condition | null = null;
        if (slots.shape === 'list') {
            const list = asList(operand);
            if (list === null || (slots.min > 1 && list.length < slots.min)) {
                return false;
            }
            terms = list;
        } else if (slots.shape === 'one') {
            if (Array.isArray(operand)) {
                return false;
            }
            terms = [operand];
        } else {
            const read = readObjectTerms(kind, operand);
            if (read === null) {
                return false;
            }
            terms = read.terms;
            operandExtra = read.extra;
            if (kind === 'if') {
                when = Condition.load(read.when);
                if (!when.acceptedByIf) {
                    return false;
                }
            }
        }
        Object.assign(this, { kind, terms: terms.map(term => NumericExpression.load(term)), when, operandExtra, extra: unknownKeys(value, [kind]) });
        return true;
    }

    static engine(name: string): NumericExpression {
        return Object.assign(new NumericExpression(), { kind: 'engine', name });
    }

    /** True for a number or a variable: what a calculation takes as its first term. */
    private get isLeaf(): boolean {
        return this.kind === 'number' || this.kind === 'variable' || this.kind === 'engine';
    }

    /**
     * Changes the kind in place, keeping the terms where the new kind holds them (by position: the first term stays the
     * first); a number or a variable becomes the first term of a new calculation, and missing slots start at the kind's
     * neutral numbers.
     */
    setKind(kind: Exclude<NumericKind, 'raw'>): void {
        if (kind === this.kind) {
            return;
        }
        const terms = this.kind === 'raw' ? [] : this.isLeaf ? [this.clone()] : this.terms;
        if (isOperation(kind)) {
            const slots = OPERATION_SLOTS[kind];
            if (slots.shape === 'list') {
                const neutral = slots.defaults[0];
                const kept = kind === 'add' || kind === 'multiply'
                    ? (this.isLeaf ? [...terms, NumericExpression.number(neutral)] : terms.length > 0 ? terms : [])
                    : terms;
                const padded = [...kept];
                while (padded.length < (kind === 'add' || kind === 'multiply' ? 2 : slots.min)) {
                    padded.push(NumericExpression.number(neutral));
                }
                this.terms = padded;
            } else {
                const count = slots.min;
                this.terms = Array.from({ length: count }, (_, i) => terms[i] ?? NumericExpression.number(slots.defaults[i]));
            }
            this.when = kind === 'if' ? this.when ?? Condition.of('mobile') : null;
        } else {
            this.terms = [];
            this.when = null;
        }
        // the author's variables and the engine's do not share names
        if (kind === 'variable' || kind === 'engine') {
            this.name = '';
        }
        this.operandExtra = {};
        this.kind = kind;
        this.raw = null;
    }

    /** True when the game can calculate this when it reads a field: no author's variables, play values or raw values. */
    get knownWhenRead(): boolean {
        switch (this.kind) {
            case 'variable': case 'raw': return false;
            case 'engine': return engineVariable(this.name)?.knownFrom !== 'play';
            default: return this.terms.every(term => term.knownWhenRead);
        }
    }

    /** Problems that keep the condition from being saved. */
    get invalid(): boolean {
        switch (this.kind) {
            case 'variable': case 'engine': return this.name.trim() === '';
            case 'number': case 'raw': return false;
            case 'if': return this.when === null || this.when.invalid || this.terms.some(term => term.invalid);
            default: return this.terms.length < OPERATION_SLOTS[this.kind].min || this.terms.some(term => term.invalid);
        }
    }

    getSnakeParams(): unknown {
        switch (this.kind) {
            case 'number': return this.value;
            case 'variable': return variableParams(this.scope, this.name.trim(), this.extra);
            case 'engine': return engineVariableName(this.raw) === this.name ? this.raw : `{{${this.name}}}`;
            case 'raw': return structuredClone(this.raw);
            default: return withUnknownKeys({ [this.kind]: this.operand() }, this.extra);
        }
    }

    /** What an operation saves under its key. */
    private operand(): unknown {
        const kind = this.kind as OperationKind;
        const terms = this.terms.map(term => term.getSnakeParams());
        switch (OPERATION_SLOTS[kind].shape) {
            case 'list': return terms;
            case 'one': return terms[0] ?? 0;
            default: {
                const keys = OBJECT_KEYS[kind] ?? [];
                const object: JsonObject = kind === 'map_range'
                    ? { value: terms[0], from: terms.slice(1, 3), to: terms.slice(3, 5) }
                    : kind === 'if'
                        ? { when: this.when?.getSnakeParams() ?? true, then: terms[0], else: terms[1] }
                        : Object.fromEntries(keys.map((key, i) => [key, terms[i]]));
                return withUnknownKeys(object, this.operandExtra);
            }
        }
    }

    describe(): string {
        const part = (index: number): string => this.terms[index]?.describeIn(this.kind) ?? '0';
        const plain = (index: number): string => this.terms[index]?.describe() ?? '0';
        switch (this.kind) {
            case 'number': return String(this.value);
            case 'variable': return `${SCOPE_WORDS[this.scope]} ${this.name}`;
            case 'engine': return engineVariable(this.name)?.label ?? `{{${this.name}}}`;
            case 'add': return this.terms.map(term => term.describeIn('add')).join(' + ');
            case 'multiply': return this.terms.map(term => term.describeIn('multiply')).join(' × ');
            case 'minus': return `-${part(0)}`;
            case 'lowest': return `smallest of (${this.terms.map(term => term.describe()).join(', ')})`;
            case 'highest': return `largest of (${this.terms.map(term => term.describe()).join(', ')})`;
            case 'clamp': return `${plain(0)}, between ${plain(1)} and ${plain(2)}`;
            case 'map_range': return `${part(0)} rescaled from ${part(1)}–${part(2)} to ${part(3)}–${part(4)}`;
            case 'round': return `rounded (${plain(0)})`;
            case 'floor': return `rounded down (${plain(0)})`;
            case 'ceil': return `rounded up (${plain(0)})`;
            case 'abs': return `|${plain(0)}|`;
            case 'mod': return `${part(0)} mod ${part(1)}`;
            case 'pow': return `${part(0)} ^ ${part(1)}`;
            case 'if': return `If ${this.when?.describe() ?? 'always'}: ${plain(0)}, otherwise ${plain(1)}`;
            case 'raw': return rawSummary(this.raw);
        }
    }

    /** The summary as a term of `parent`: what would read ambiguously goes in parentheses. */
    private describeIn(parent: NumericKind): string {
        const infix = parent === 'add' || parent === 'multiply' || parent === 'minus' || parent === 'mod' || parent === 'pow' || parent === 'map_range';
        const compound = this.kind === 'clamp' || this.kind === 'map_range' || this.kind === 'mod' || this.kind === 'pow' || this.kind === 'if';
        const needsParentheses = (this.kind === 'add' && parent !== 'add') || (this.kind === 'multiply' && parent !== 'add' && parent !== 'multiply')
            || ((this.kind === 'variable' || this.kind === 'engine') && parent === 'minus')
            || (this.kind === 'minus' && (parent === 'mod' || parent === 'pow' || parent === 'map_range'))
            || (this.kind === 'number' && this.value < 0 && (parent === 'pow' || parent === 'mod'))
            || (compound && infix);
        return needsParentheses ? `(${this.describe()})` : this.describe();
    }

    clone(): NumericExpression {
        return Object.assign(new NumericExpression(), this, {
            terms: this.terms.map(term => term.clone()), when: this.when?.clone() ?? null,
            extra: structuredClone(this.extra), operandExtra: structuredClone(this.operandExtra), raw: structuredClone(this.raw)
        });
    }
}
