import { JsonObject, asRecord, isRecord, str } from '../utils';

/** A template type the editor offers: a node type of the engine's schema (`$defs`), or `number` for a plain number. */
export interface TemplateKind {
    kind: string;
    label: string;
}

/** The template types offered when creating a template, in the order shown. */
export const TEMPLATE_KINDS: readonly TemplateKind[] = [
    { kind: 'action', label: 'Action' },
    { kind: 'action_list', label: 'Action list' },
    { kind: 'axis_position', label: 'Axis position' },
    { kind: 'condition', label: 'Condition' },
    { kind: 'fail_strategy', label: 'Failure strategy' },
    { kind: 'fail_strategy_list', label: 'Failure strategy list' },
    { kind: 'fruit_item', label: 'Item' },
    { kind: 'map_section', label: 'Map section' },
    { kind: 'number', label: 'Number' },
    { kind: 'quantity', label: 'Quantity' }
];

/**
 * The graphic types: the game's elements drawn by a template. They cannot be written by hand nor edited, so they are
 * not among the types offered when adding a template.
 */
export const GRAPHIC_KINDS = [
    { kind: 'graphic_snake_head', label: 'Snake head graphic' },
    { kind: 'graphic_snake_body', label: 'Snake body graphic' },
    { kind: 'graphic_item', label: 'Item graphic' },
    { kind: 'graphic_enemy', label: 'Enemy graphic' },
    { kind: 'graphic_wall', label: 'Wall graphic' },
    { kind: 'graphic_effect', label: 'Effect graphic' }
] as const satisfies readonly TemplateKind[];
export type GraphicKind = typeof GRAPHIC_KINDS[number]['kind'];

/** A graphic of a generation: it is in Unused graphics until an adventure is saved with a copy of it. */
export interface GraphicOrigin {
    generation: string;
    type: GraphicKind;
}

/** What the inner templates of a graphic are. */
const GRAPHIC_PART_KINDS: readonly TemplateKind[] = [
    { kind: 'graphic_frame', label: 'Graphic shape' },
    { kind: 'graphic_value', label: 'Graphic number' },
    { kind: 'graphic_color', label: 'Graphic colour' },
    { kind: 'graphic_position', label: 'Graphic position' }
];

export function isGraphicKind(kind: string | null): kind is GraphicKind {
    return GRAPHIC_KINDS.some(k => k.kind === kind);
}

/** True for a part of a graphic, which only means something inside it. */
export function isGraphicPartKind(kind: string | null): boolean {
    return GRAPHIC_PART_KINDS.some(k => k.kind === kind);
}

/**
 * The types of inner template a template of each type can use: those its body's editors offer a template for (and the
 * ones those bodies can use in turn, which are the same). An Item body, for instance, has conditions, actions,
 * strategies and x/y, but no item based on a template. A type missing here (a single action or strategy, a number, a
 * quantity, an axis position) has nothing to gain from them: its body is one value.
 */
const USEFUL_INNER_KINDS: Readonly<Record<string, readonly string[]>> = {
    fruit_item: ['action', 'axis_position', 'condition', 'fail_strategy'],
    fail_strategy_list: ['fail_strategy'],
    map_section: ['action', 'action_list', 'fail_strategy', 'fail_strategy_list'],
    condition: ['condition'],
    action_list: ['action']
};

/** The template types offered when adding an inner template to a template of that type; empty: none is offered. */
export function innerTemplateKinds(kind: string | null): TemplateKind[] {
    const useful = kind === null ? [] : USEFUL_INNER_KINDS[kind] ?? [];
    return TEMPLATE_KINDS.filter(k => useful.includes(k.kind));
}

export function kindLabel(kind: string | null): string {
    return [...TEMPLATE_KINDS, ...GRAPHIC_KINDS, ...GRAPHIC_PART_KINDS].find(k => k.kind === kind)?.label ?? (kind === null ? 'Untyped' : kind);
}

/** How the editor shows a parameter of a graphic; its default value is in the body. */
export interface GraphicParameter {
    name: string;
    label: string;
    type: 'number' | 'color';
    min?: number;
    max?: number;
    step?: number;
}

/** The readable entries of a graphic's parameter information. */
export function readGraphicParameters(value: unknown): GraphicParameter[] {
    return (Array.isArray(value) ? value : []).flatMap((entry: unknown) => {
        const { name, label, type, min, max, step } = asRecord(entry);
        if (typeof name !== 'string' || (type !== 'number' && type !== 'color')) {
            return [];
        }
        return [{
            name, label: str(label) ?? name, type,
            ...(typeof min === 'number' && { min }), ...(typeof max === 'number' && { max }), ...(typeof step === 'number' && step > 0 && { step })
        }];
    });
}

/** A new template's body before it is edited. */
export function initialTemplateBody(kind: string): unknown {
    switch (kind) {
        case 'fail_strategy_list': case 'action_list': return [];
        case 'condition': return true;
        case 'number': case 'quantity': case 'axis_position': return 0;
        default: return {};
    }
}

/** Name prefixes the API uses for the library and inner templates it turns into local ones. */
export const RESERVED_TEMPLATE_PREFIXES: readonly string[] = ['__ut_', '__pt_', '__it_'];

export function isReservedTemplateName(name: string): boolean {
    return RESERVED_TEMPLATE_PREFIXES.some(prefix => name.startsWith(prefix));
}

/** Calls `visit` for each object of the value, at any depth. */
function forEachRecord(value: unknown, visit: (record: JsonObject) => void): void {
    if (Array.isArray(value)) {
        value.forEach(item => forEachRecord(item, visit));
    } else if (isRecord(value)) {
        visit(value);
        Object.values(value).forEach(item => forEachRecord(item, visit));
    }
}

/** True when the object uses the inner template `name` (`inner_template: name` or `{template_name: name}`). */
function usesInner(record: JsonObject, name: string): boolean {
    const reference = record['inner_template'];
    return reference === name || (isRecord(reference) && reference['template_name'] === name);
}

/** Where a container's body and its inner templates use its inner template `name`, in words. */
export function findInnerTemplateUses(container: TemplateDefinition, name: string): string[] {
    const parts: [string, unknown][] = [
        [`the template "${container.name}"`, container.value],
        ...container.inner.definitions.map((inner): [string, unknown] => [`the inner template "${inner.name}"`, inner.value])
    ];
    return parts.flatMap(([label, value]) => {
        let count = 0;
        forEachRecord(value, record => { if (usesInner(record, name)) { count++; } });
        return count === 0 ? [] : [count === 1 ? label : `${label} (${count} uses)`];
    });
}

/** The other inner templates of the container that `inner` uses, directly or through each other, in the container's order. */
export function reachedInnerTemplates(container: TemplateDefinition, inner: TemplateDefinition): TemplateDefinition[] {
    const invalid = container.inner.invalid();
    const siblings = container.inner.definitions.filter(d => d.readable && !invalid.has(d) && d !== inner);
    const reached = new Set<TemplateDefinition>();
    const queue: TemplateDefinition[] = [inner];
    // the loop also visits the templates pushed while it runs
    for (const current of queue) {
        forEachRecord(current.value, record => {
            for (const sibling of siblings) {
                if (!reached.has(sibling) && usesInner(record, sibling.name)) {
                    reached.add(sibling);
                    queue.push(sibling);
                }
            }
        });
    }
    return siblings.filter(sibling => reached.has(sibling));
}

/** Renames, in place, the uses of a container's inner template `from` in its body and its inner templates. */
export function renameInnerTemplateUses(container: TemplateDefinition, from: string, to: string): void {
    for (const value of [container.value, ...container.inner.definitions.map(inner => inner.value)]) {
        forEachRecord(value, record => {
            const reference = record['inner_template'];
            if (reference === from) {
                record['inner_template'] = to;
            } else if (isRecord(reference) && reference['template_name'] === from) {
                reference['template_name'] = to;
            }
        });
    }
}

/** A field of a template body that takes the value of a parameter: `{template_parameter: name, default_value}`. */
export interface TemplateParameter {
    /** The field's place in the body: keys and list indexes. Empty for a body that is the parameter itself. */
    path: (string | number)[];
    name: string;
    /** False: the parameter has no `default_value`. */
    hasDefault: boolean;
    /** The marker's other keys (`optional_parameter`, ...), kept. */
    extra: JsonObject;
}

export function pathText(path: readonly (string | number)[]): string {
    return path.length === 0 ? '(the whole value)' : path.join(' › ');
}

function isParameterMarker(value: unknown): value is JsonObject {
    return isRecord(value) && typeof value.template_parameter === 'string';
}

/**
 * Splits a template body into the value the type's editor edits (each parameter replaced by its default, or left out
 * when it has none) and its parameters.
 */
export function extractParameters(body: unknown): { value: unknown; parameters: TemplateParameter[] } {
    const parameters: TemplateParameter[] = [];
    const walk = (value: unknown, path: (string | number)[]): unknown => {
        if (isParameterMarker(value)) {
            const { template_parameter, default_value, ...extra } = value;
            parameters.push({ path, name: String(template_parameter), hasDefault: 'default_value' in value, extra });
            return structuredClone(default_value);
        }
        if (Array.isArray(value)) {
            return value.map((item, index) => walk(item, [...path, index]));
        }
        if (isRecord(value)) {
            const result: JsonObject = {};
            for (const [key, item] of Object.entries(value)) {
                const read = walk(item, [...path, key]);
                if (read !== undefined) {
                    result[key] = read;
                }
            }
            return result;
        }
        return structuredClone(value);
    };
    return { value: walk(body, []), parameters };
}

/** The value at a path, or undefined. */
export function valueAt(value: unknown, path: readonly (string | number)[]): unknown {
    let current = value;
    for (const step of path) {
        if (Array.isArray(current) && typeof step === 'number') {
            current = current[step];
        } else if (isRecord(current) && typeof step === 'string') {
            current = current[step];
        } else {
            return undefined;
        }
    }
    return current;
}

/** The body to save: the edited value with each parameter's marker at its place (the field's value as its default). */
export function applyParameters(value: unknown, parameters: readonly TemplateParameter[]): unknown {
    let result = structuredClone(value);
    for (const parameter of parameters) {
        const current = valueAt(result, parameter.path);
        const marker: JsonObject = { template_parameter: parameter.name };
        if (parameter.hasDefault && current !== undefined) {
            marker.default_value = structuredClone(current);
        }
        Object.assign(marker, structuredClone(parameter.extra));
        result = setAt(result, parameter.path, marker);
    }
    return result;
}

function setAt(value: unknown, path: readonly (string | number)[], item: unknown): unknown {
    if (path.length === 0) {
        return item;
    }
    const [step, ...rest] = path;
    if (typeof step === 'number') {
        const list = Array.isArray(value) ? [...value] : [];
        list[step] = setAt(list[step], rest, item);
        return list;
    }
    const record = isRecord(value) ? { ...value } : {};
    record[step] = setAt(record[step], rest, item);
    return record;
}

/**
 * One `define_templates` entry: `{template_name, template_value, _editor: {kind}, inner_templates?}`. The engine reads
 * only the name and the value (the API turns the inner templates into local ones before); `_editor.kind` is the
 * editor's type for it (a node type of the engine's schema). An entry the editor cannot read (not an object, or no
 * name) is kept in `raw` and saved unchanged. An inner template is written the same way, without inner templates of
 * its own (a list it holds is kept as loaded, and the API refuses it). A graphic also has a description and what to show
 * of its parameters: `_editor.description` and `_editor.parameters`.
 */
export class TemplateDefinition {
    name = '';
    /** The unused graphic it was copied from; known only while the adventure is being edited, never saved. */
    origin: GraphicOrigin | null = null;
    kind: string | null = null;
    value: unknown = {};
    /** Its inner templates: its own building blocks, used only by it and by each other. Always empty for an inner template. */
    inner = new TemplateLibrary(true);
    /** True for an inner template. */
    isInner = false;
    /** Loaded with an `inner_templates` list: it is saved even when empty. */
    private hadInner = false;
    /** `_editor`'s other keys (see `description` and `parameterInfo`). */
    editorExtra: JsonObject = {};
    /** The entry's other keys. */
    extra: JsonObject = {};
    raw: unknown = undefined;

    static create(name: string, kind: string | null, value: unknown, isInner = false): TemplateDefinition {
        const definition = new TemplateDefinition();
        definition.name = name;
        definition.kind = kind;
        definition.value = structuredClone(value);
        definition.isInner = isInner;
        return definition;
    }

    static fromConfiguration(entry: unknown, isInner = false): TemplateDefinition {
        const definition = new TemplateDefinition();
        definition.isInner = isInner;
        const name = isRecord(entry) ? str(entry.template_name) : null;
        if (!isRecord(entry) || name === null) {
            definition.raw = structuredClone(entry);
            return definition;
        }
        const { template_name, template_value, _editor, inner_templates, ...extra } = entry;
        void template_name;
        const editor = asRecord(_editor);
        const { kind, ...editorExtra } = editor;
        definition.name = name;
        definition.kind = str(kind);
        definition.value = structuredClone(template_value);
        definition.editorExtra = structuredClone(editorExtra);
        definition.extra = structuredClone(extra);
        if (!isInner && Array.isArray(inner_templates)) {
            definition.inner = TemplateLibrary.from(inner_templates, true);
            definition.hadInner = true;
        } else if (inner_templates !== undefined) {
            definition.extra['inner_templates'] = structuredClone(inner_templates);
        }
        return definition;
    }

    get readable(): boolean {
        return this.raw === undefined;
    }

    /** Its text for the author; empty when it has none. */
    get description(): string {
        return str(this.editorExtra['description']) ?? '';
    }

    set description(text: string) {
        if (text === '') {
            delete this.editorExtra['description'];
        } else {
            this.editorExtra['description'] = text;
        }
    }

    /** How to show the parameters of a graphic. */
    get parameterInfo(): GraphicParameter[] {
        return readGraphicParameters(this.editorExtra['parameters']);
    }

    /** What its `_editor` holds for a graphic besides its type, to keep when it is copied or becomes an inner template. */
    get graphicInfo(): JsonObject | undefined {
        const { description, parameters } = this.editorExtra;
        return !isGraphicKind(this.kind) ? undefined : structuredClone({
            ...(description !== undefined && { description }), ...(parameters !== undefined && { parameters })
        });
    }

    /** The parameters of its body. */
    get parameters(): TemplateParameter[] {
        return extractParameters(this.value).parameters;
    }

    clone(): TemplateDefinition {
        const copy = TemplateDefinition.fromConfiguration(this.getSnakeParams(), this.isInner);
        copy.origin = this.origin;
        return copy;
    }

    getSnakeParams(): unknown {
        if (!this.readable) {
            return structuredClone(this.raw);
        }
        const editor: JsonObject = { ...structuredClone(this.editorExtra) };
        if (this.kind !== null) {
            editor.kind = this.kind;
        }
        const result: JsonObject = { template_name: this.name };
        if (Object.keys(editor).length > 0) {
            result._editor = editor;
        }
        result.template_value = structuredClone(this.value);
        const inner = this.inner.validValues();
        if (inner.length > 0 || this.hadInner) {
            result.inner_templates = inner;
        }
        return { ...result, ...structuredClone(this.extra) };
    }
}

/**
 * A section's `define_templates`: a list, or one entry (saved the same way while it holds exactly one). Also a
 * template's `inner_templates` (`inner`), always a list.
 */
export class TemplateLibrary {
    definitions: TemplateDefinition[] = [];
    private single = false;

    /** True for a template's inner templates. */
    constructor(readonly ofInnerTemplates = false) {}

    static from(value: unknown, ofInnerTemplates = false): TemplateLibrary {
        const library = new TemplateLibrary(ofInnerTemplates);
        library.single = !ofInnerTemplates && !Array.isArray(value);
        library.definitions = (Array.isArray(value) ? value : [value]).map(entry => TemplateDefinition.fromConfiguration(entry, ofInnerTemplates));
        return library;
    }

    /** The saved values of its valid definitions. */
    validValues(): unknown[] {
        const invalid = this.invalid();
        return this.definitions.filter(d => !invalid.has(d)).map(d => d.getSnakeParams());
    }

    /** The definitions whose name is empty, reserved or repeats an earlier one: invalid, and not saved. */
    invalid(): Set<TemplateDefinition> {
        const seen = new Set<string>();
        const invalid = new Set<TemplateDefinition>();
        for (const definition of this.definitions.filter(d => d.readable)) {
            if (definition.name.trim() === '' || isReservedTemplateName(definition.name) || seen.has(definition.name)) {
                invalid.add(definition);
            }
            seen.add(definition.name);
        }
        return invalid;
    }

    clone(): TemplateLibrary {
        const copy = TemplateLibrary.from(this.definitions.map(d => d.getSnakeParams()), this.ofInnerTemplates);
        copy.single = this.single;
        copy.definitions.forEach((definition, i) => { definition.origin = this.definitions[i].origin; });
        return copy;
    }

    /** The saved value; null when it holds no valid definition. */
    getSnakeParams(): unknown {
        const values = this.validValues();
        if (values.length === 0) {
            return null;
        }
        return this.single && values.length === 1 ? values[0] : values;
    }
}
