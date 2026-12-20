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

export function kindLabel(kind: string | null): string {
    return TEMPLATE_KINDS.find(k => k.kind === kind)?.label ?? (kind === null ? 'Untyped' : kind);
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

/** Name prefixes the API uses for the library templates it turns into local ones. */
export const RESERVED_TEMPLATE_PREFIXES: readonly string[] = ['__ut_', '__pt_'];

export function isReservedTemplateName(name: string): boolean {
    return RESERVED_TEMPLATE_PREFIXES.some(prefix => name.startsWith(prefix));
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

/** The places of the value's plain fields (numbers, booleans, text), which can be made parameters. */
export function leafPaths(value: unknown, path: (string | number)[] = []): (string | number)[][] {
    if (Array.isArray(value)) {
        return value.flatMap((item, index) => leafPaths(item, [...path, index]));
    }
    if (isRecord(value)) {
        return Object.entries(value).flatMap(([key, item]) => leafPaths(item, [...path, key]));
    }
    return value === undefined || value === null ? [] : [path];
}

/**
 * One `define_templates` entry: `{template_name, template_value, _editor: {kind}}`. The engine reads only the name and
 * the value; `_editor.kind` is the editor's type for it (a node type of the engine's schema). An entry the editor
 * cannot read (not an object, or no name) is kept in `raw` and saved unchanged.
 */
export class TemplateDefinition {
    name = '';
    kind: string | null = null;
    value: unknown = {};
    /** `_editor`'s other keys. */
    editorExtra: JsonObject = {};
    /** The entry's other keys. */
    extra: JsonObject = {};
    raw: unknown = undefined;

    static create(name: string, kind: string | null, value: unknown): TemplateDefinition {
        const definition = new TemplateDefinition();
        definition.name = name;
        definition.kind = kind;
        definition.value = structuredClone(value);
        return definition;
    }

    static fromConfiguration(entry: unknown): TemplateDefinition {
        const definition = new TemplateDefinition();
        const name = isRecord(entry) ? str(entry.template_name) : null;
        if (!isRecord(entry) || name === null) {
            definition.raw = structuredClone(entry);
            return definition;
        }
        const { template_name, template_value, _editor, ...extra } = entry;
        void template_name;
        const editor = asRecord(_editor);
        const { kind, ...editorExtra } = editor;
        definition.name = name;
        definition.kind = str(kind);
        definition.value = structuredClone(template_value);
        definition.editorExtra = structuredClone(editorExtra);
        definition.extra = structuredClone(extra);
        return definition;
    }

    get readable(): boolean {
        return this.raw === undefined;
    }

    /** The parameters of its body. */
    get parameters(): TemplateParameter[] {
        return extractParameters(this.value).parameters;
    }

    clone(): TemplateDefinition {
        const copy = TemplateDefinition.fromConfiguration(this.getSnakeParams());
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
        return { ...result, ...structuredClone(this.extra) };
    }
}

/** A section's `define_templates`: a list, or one entry (saved the same way while it holds exactly one). */
export class TemplateLibrary {
    definitions: TemplateDefinition[] = [];
    private single = false;

    static from(value: unknown): TemplateLibrary {
        const library = new TemplateLibrary();
        library.single = !Array.isArray(value);
        library.definitions = (Array.isArray(value) ? value : [value]).map(entry => TemplateDefinition.fromConfiguration(entry));
        return library;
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
        const copy = TemplateLibrary.from(this.definitions.map(d => d.getSnakeParams()));
        copy.single = this.single;
        return copy;
    }

    /** The saved value; null when it holds no valid definition. */
    getSnakeParams(): unknown {
        const invalid = this.invalid();
        const values = this.definitions.filter(d => !invalid.has(d)).map(d => d.getSnakeParams());
        if (values.length === 0) {
            return null;
        }
        return this.single && values.length === 1 ? values[0] : values;
    }
}
