import { JsonObject, TEMPLATE_USE_KEYS, TemplateUseKey, isRecord, isTemplateUse, str } from '../utils';

/**
 * A value the game replaces through a template, in any of its forms:
 * - `{template: 'name', ...overrides}` or `{template: {template_name: 'name', ...parameters}, ...overrides}`;
 * - the same with `base_template` (the game's built-in templates);
 * - `{t_complement: [...], ...own keys}` and `{t_random_order: [...]}`.
 * It saves exactly what it loaded until it is edited.
 */
export class TemplateUse {
    /** The key that makes the object a template use. */
    form: TemplateUseKey = 'template';
    /** The template's name, for a `template` or `base_template` use the editor can read. */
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
        if (form === 'template' || form === 'base_template') {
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
}

/** A deep copy of the record without one key. */
function without(record: JsonObject, key: string): JsonObject {
    return structuredClone(Object.fromEntries(Object.entries(record).filter(([k]) => k !== key)));
}

/** The use the editor can edit in place of a kept value: a `template` use naming its template; else null (kept read-only). */
export function editableUse(value: unknown): TemplateUse | null {
    const use = TemplateUse.fromConfiguration(value);
    return use !== null && use.form === 'template' && use.name !== null ? use : null;
}
