import { UserTemplateType } from './userTemplate';

export type PublicTemplateState = 'available' | 'disabled' | 'removed';

/** A parameter of a published body, as the API lists it. */
export interface PublicTemplateParameter {
    name: string;
    default_value?: unknown;
    optional: boolean;
}

/** A published version of a template. The API never sends its body. */
export interface PublicTemplate {
    _id: string;
    template_name: string;
    description: string;
    template_type: UserTemplateType;
    template_version: number;
    creator_name: string;
    publication_date: string;
    state: PublicTemplateState;
    parameters: PublicTemplateParameter[];
    /** True for the signed-in user's own. */
    mine: boolean;
    /** The user template it was published from; only for `mine`. */
    user_template_id?: string;
}

/** What is known of a template that is no longer served. */
export interface RemovedTemplate {
    _id: string;
    state: 'removed';
    template_name: string;
    creator_name: string;
    template_version: number | null;
}

export type KnownPublicTemplate = PublicTemplate | RemovedTemplate;

export function publicTemplateLabel(template: KnownPublicTemplate): string {
    const version = template.template_version === null ? '' : ` v${template.template_version}`;
    return `${template.template_name}${version}`;
}

export interface PublicTemplatePage {
    items: PublicTemplate[];
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}

export interface PublicTemplateFilters {
    creator?: string;
    mine?: boolean;
    /** With `mine`, the disabled ones too. */
    disabled?: boolean;
    type?: UserTemplateType;
    q?: string;
    version?: number;
    latest?: boolean;
    page?: number;
    limit?: number;
}
