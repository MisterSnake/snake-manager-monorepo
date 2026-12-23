import { GraphicParameter } from './templateLibrary';
import { UserTemplateType } from './userTemplate';

export type PublicTemplateState = 'available' | 'disabled' | 'removed';

/** A parameter of a published body, as the API lists it. */
export interface PublicTemplateParameter {
    name: string;
    default_value?: unknown;
    optional: boolean;
}

/** A published version of a template. The API never sends its body, but for a graphic's (`PublicGraphic`). */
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
    /** The names and types of its inner templates (never their bodies). */
    inner_templates?: { template_name: string; kind: string | null }[];
    /** True for the signed-in user's own. */
    mine: boolean;
    /** The user template it was published from; only for `mine`. */
    user_template_id?: string;
}

/** What drawing a public graphic needs. */
export interface PublicGraphic {
    template: unknown;
    inner_templates: Record<string, unknown>[];
    parameter_info: GraphicParameter[];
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

/** A rename in a version to publish: the inner template `inner` of `template` (null: the template itself) becomes `name`. */
export interface PublishRename {
    template: string;
    inner: string | null;
    name: string;
}

/** The version publishing would create, as the API builds it from the saved templates. */
export interface PublishPreview {
    template: unknown;
    inner_templates: Record<string, unknown>[];
    /** How to show the parameters of a graphic. */
    parameter_info?: GraphicParameter[];
    renames: PublishRename[];
    /** True when it is the version published last. */
    published: boolean;
}
