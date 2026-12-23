import { GRAPHIC_KINDS, GraphicKind, GraphicParameter } from './templateLibrary';

/** The types a user template can have: a node type of the engine's schema (`$defs`). */
export type UserTemplateType = 'fruit_item' | 'fail_strategy_list' | GraphicKind;

/** The types whose body is written in the editor: those offered when creating one. */
export const USER_TEMPLATE_TYPES: readonly { type: UserTemplateType; label: string }[] = [
    { type: 'fruit_item', label: 'Fruit template' },
    { type: 'fail_strategy_list', label: 'Failure Strategy List' }
];

/** Every type, for labels and filters. */
export const ALL_USER_TEMPLATE_TYPES: readonly { type: UserTemplateType; label: string }[] = [
    ...USER_TEMPLATE_TYPES, ...GRAPHIC_KINDS.map(({ kind, label }) => ({ type: kind, label }))
];

export function userTemplateTypeLabel(type: UserTemplateType): string {
    return ALL_USER_TEMPLATE_TYPES.find(t => t.type === type)?.label ?? type;
}

/** A template of the user's library as the list gives it (without its body). */
export interface UserTemplateSummary {
    _id: string;
    name: string;
    description: string;
    enabled: boolean;
    template_type: UserTemplateType;
    creation_date: string;
    modification_date: string;
}

/** An inner template as the API stores it: a local template definition, `{template_name, _editor: {kind}, template_value}`. */
export type InnerTemplateEntry = Record<string, unknown>;

export interface UserTemplate extends UserTemplateSummary {
    template: unknown;
    /** Its own building blocks, used only by it and by each other; absent from the list, which has no bodies. */
    inner_templates?: InnerTemplateEntry[];
    /** How to show the parameters of a graphic. */
    parameter_info?: GraphicParameter[];
    /** The hash of the saved body and inner templates, which a publication is prepared from. */
    template_hash?: string;
    /** The name of its public templates; empty until first published. */
    public_name?: string;
}

export interface NewUserTemplate {
    name: string;
    description?: string;
    template_type: UserTemplateType;
    template: unknown;
    inner_templates?: InnerTemplateEntry[];
    parameter_info?: GraphicParameter[];
}

export interface UserTemplateUpdate {
    name?: string;
    description?: string;
    enabled?: boolean;
    template?: unknown;
    inner_templates?: InnerTemplateEntry[];
}
