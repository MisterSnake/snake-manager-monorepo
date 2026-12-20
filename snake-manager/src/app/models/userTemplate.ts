/** The types a user template can have: a node type of the engine's schema (`$defs`). */
export type UserTemplateType = 'fruit_item' | 'fail_strategy_list';

export const USER_TEMPLATE_TYPES: readonly { type: UserTemplateType; label: string }[] = [
    { type: 'fruit_item', label: 'Fruit template' },
    { type: 'fail_strategy_list', label: 'Failure Strategy List' }
];

export function userTemplateTypeLabel(type: UserTemplateType): string {
    return USER_TEMPLATE_TYPES.find(t => t.type === type)?.label ?? type;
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

export interface UserTemplate extends UserTemplateSummary {
    template: unknown;
    /** The hash of the saved body, which a publication is prepared from. */
    template_hash?: string;
    /** The name of its public templates; empty until first published. */
    public_name?: string;
}

export interface NewUserTemplate {
    name: string;
    description?: string;
    template_type: UserTemplateType;
    template: unknown;
}

export interface UserTemplateUpdate {
    name?: string;
    description?: string;
    enabled?: boolean;
    template?: unknown;
}
