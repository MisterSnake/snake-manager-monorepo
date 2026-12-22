import { JsonObject, TEMPLATE_USE_KEYS, TemplateUseKey, isRecord, isTemplateUse, str } from '../utils';

/**
 * A value the game replaces through a template, in any of its forms:
 * - `{template: 'name', ...overrides}` or `{template: {template_name: 'name', ...parameters}, ...overrides}`;
 * - the same with `base_template` (the game's built-in templates);
 * - `{user_template: id, ...}` or `{user_template: {template_name: id, ...parameters}, ...}` (the user's library);
 * - the same with `public_template` (a published template);
 * - the same with `inner_template` (an inner template of the template that holds the value, by name);
 * - `{t_complement: [...], ...own keys}` and `{t_random_order: [...]}`.
 * It saves exactly what it loaded until it is edited.
 */
export class TemplateUse {
    /** The key that makes the object a template use. */
    form: TemplateUseKey = 'template';
    /** The template's name (a library template's id), for a `template`, `user_template`, `public_template` or `base_template` use the editor can read. */
    name: string | null = null;
    /** True when the name is written as `{template_name, ...parameters}` (even with no parameters). */
    withParameters = false;
    /** The keys next to `template_name`. */
    parameters: JsonObject = {};
    /** The value of the form's key when it is not a name: the list of `t_complement` or `t_random_order`, or an unreadable reference. */
    raw: unknown = null;
    /** The object's other keys: overrides of the template's top-level keys (own keys for `t_complement`). */
    overrides: JsonObject = {};

    /** True for a use of the game's built-in templates (`base_template`). */
    get base(): boolean {
        return this.form === 'base_template';
    }

    /** Where the template is kept, for one of the user's library, a public one or an inner one; null for any other use. */
    get source(): TemplateSource | null {
        return this.form === 'user_template' ? 'user' : this.form === 'public_template' ? 'public'
            : this.form === 'inner_template' ? 'inner' : null;
    }

    /** The use described by the value, or null when it is not a template use. */
    static fromConfiguration(value: unknown): TemplateUse | null {
        if (!isTemplateUse(value)) {
            return null;
        }
        const use = new TemplateUse();
        const form = TEMPLATE_USE_KEYS.find(key => key in value) ?? 'template';
        use.form = form;
        const reference = value[form];
        use.overrides = without(value, form);
        if (form === 'template' || form === 'user_template' || form === 'public_template' || form === 'inner_template' || form === 'base_template') {
            const name = str(reference);
            const nameKey = isRecord(reference) ? str(reference.template_name) : null;
            if (name !== null) {
                use.name = name;
                return use;
            }
            if (isRecord(reference) && nameKey !== null) {
                use.name = nameKey;
                use.withParameters = true;
                use.parameters = without(reference, 'template_name');
                return use;
            }
        }
        use.raw = structuredClone(reference);
        return use;
    }

    getSnakeParams(): JsonObject {
        let reference: unknown;
        if (this.name === null) {
            reference = structuredClone(this.raw);
        } else if (this.withParameters) {
            reference = { template_name: this.name, ...structuredClone(this.parameters) };
        } else {
            reference = this.name;
        }
        return { [this.form]: reference, ...structuredClone(this.overrides) };
    }

    /** The reference alone (name and parameters), without the overrides. */
    reference(): JsonObject {
        const saved = this.getSnakeParams();
        return { [this.form]: saved[this.form] };
    }
}

/** Where a library template is kept. */
export type LibrarySource = 'user' | 'public';

/** Where a template used by name is, besides the section's own templates: the library, or its container (inner). */
export type TemplateSource = LibrarySource | 'inner';

/** True for a template of the user's library or a public one. */
export function isLibrarySource(source: TemplateSource | null | undefined): source is LibrarySource {
    return source === 'user' || source === 'public';
}

/** The key that refers to a template of each source (a local one has none). */
export function referenceForm(source: TemplateSource | undefined): 'template' | `${TemplateSource}_template` {
    return source === undefined ? 'template' : `${source}_template`;
}

/** A use of the chosen template: a local or inner one by name, a library one by id. */
export function referenceTo(option: { name: string; source?: TemplateSource }): JsonObject {
    return { [referenceForm(option.source)]: option.name };
}

/** The public templates the value refers to directly, each once. */
export function collectPublicReferences(value: unknown): string[] {
    const ids = new Set<string>();
    const walk = (item: unknown): void => {
        if (Array.isArray(item)) {
            item.forEach(walk);
        } else if (isRecord(item)) {
            const reference = item['public_template'];
            const id = str(reference) ?? (isRecord(reference) ? str(reference['template_name']) : null);
            if (id !== null) {
                ids.add(id);
            }
            Object.values(item).forEach(walk);
        }
    };
    walk(value);
    return [...ids];
}

/** A copy of the value with its uses of public template `from` referring to `to`, and how many there were. */
export function replacePublicReferences<T>(value: T, from: string, to: string): { value: T; count: number } {
    const copy = structuredClone(value);
    let count = 0;
    const walk = (item: unknown): void => {
        if (Array.isArray(item)) {
            item.forEach(walk);
            return;
        }
        if (!isRecord(item)) {
            return;
        }
        const reference = item['public_template'];
        if (reference === from) {
            item['public_template'] = to;
            count++;
        } else if (isRecord(reference) && reference['template_name'] === from) {
            reference['template_name'] = to;
            count++;
        }
        Object.values(item).forEach(walk);
    };
    walk(copy);
    return { value: copy, count };
}

/** A deep copy of the record without one key. */
function without(record: JsonObject, key: string): JsonObject {
    return structuredClone(Object.fromEntries(Object.entries(record).filter(([k]) => k !== key)));
}

/** The use the editor can edit in place of a kept value: a `template` or library use naming its template; else null (kept read-only). */
export function editableUse(value: unknown): TemplateUse | null {
    const use = TemplateUse.fromConfiguration(value);
    return use !== null && (use.form === 'template' || use.source !== null) && use.name !== null ? use : null;
}
