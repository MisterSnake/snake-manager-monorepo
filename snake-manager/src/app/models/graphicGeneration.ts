import { GraphicKind, GraphicParameter, isReservedTemplateName } from './templateLibrary';
import { TemplateUse } from './templateUse';
import { InnerTemplateEntry } from './userTemplate';

/** A graphic as the API gives it: a template of the library that is not saved anywhere yet. */
export interface GeneratedGraphic {
    template_type: GraphicKind;
    name: string;
    description: string;
    template: unknown;
    inner_templates: InnerTemplateEntry[];
    parameter_info: GraphicParameter[];
}

export type GenerationStatus = 'running' | 'ready' | 'declined' | 'failed' | 'unavailable';

/** One type, or the snake's head and body. */
export const SNAKE_TYPES: readonly GraphicKind[] = ['graphic_snake_head', 'graphic_snake_body'];

/** A generation as the API answers it. */
export interface GraphicGeneration {
    _id: string;
    status: GenerationStatus;
    types: GraphicKind[];
    animated: boolean;
    description: string;
    change?: string;
    started_at: string;
    /** Only when it is ready: an unused graphic, until it is saved, used or discarded. */
    graphics?: GeneratedGraphic[];
    ready_at?: string;
    /** Why the model declined, in its words; it may be empty. */
    message?: string;
    /** How many more retries do not count. */
    free_retries: number;
}

/** A page of the unused graphics, with the generation in progress; the newest first. */
export interface GenerationPage {
    items: GraphicGeneration[];
    page: number;
    totalPages: number;
}

/** What the engine found wrong in a graphic: sent with a retry, never shown. */
export interface ReportedProblem {
    graphic: GraphicKind;
    code: string;
    path: string;
    detail: string;
}

/** A generation with what the engine says of its graphics. */
export interface CheckedGeneration extends GraphicGeneration {
    problems: readonly ReportedProblem[];
}

export interface GenerationQuota {
    limit: number;
    used: number;
    available: boolean;
}

/** What the author asks for. With `base`, `text` is the change that makes a variant of it. */
export interface GenerationRequest {
    types: readonly GraphicKind[];
    animated: boolean;
    text: string;
    base: GeneratedGraphic | null;
}

/** Where the dialog was opened, and what accepting does there. */
export interface GeneratorTarget {
    /** The only type that fits there; missing: any. */
    kind?: GraphicKind;
    /** The place is one of the snake's two, and can fill the other one too. */
    pair?: boolean;
    /** The graphic to make a variant of. */
    base?: GeneratedGraphic;
    /** The section's templates; missing: only a user template can be created. */
    library?: GraphicLibrary | null;
    /** Uses the new templates in the place, by type. */
    use?: (uses: ReadonlyMap<GraphicKind, TemplateUse>) => void;
    /** After the templates were created. */
    accepted?: () => void;
}

/** The templates of the section being edited, as a new graphic needs them. */
export interface GraphicLibrary {
    /** True when a template the section can use has that name. */
    taken(name: string): boolean;
    /** Adds the graphics of a generation as templates of the section, to be saved with it. */
    addGraphics(graphics: readonly GeneratedGraphic[], generation: string): void;
}

/** What is wrong with each name for new templates, in order; `same` compares two names, `taken` says whether one is in use. */
export function graphicNameErrors(names: readonly string[], same: (a: string, b: string) => boolean, taken: (name: string) => boolean): (string | null)[] {
    return names.map((name, i) => {
        if (name === '' || isReservedTemplateName(name)) {
            return 'Choose a name that does not start with __ut_, __pt_ or __it_.';
        }
        if (names.slice(0, i).some(other => same(other, name))) {
            return 'Give each one its own name.';
        }
        return taken(name) ? `There is already a template named "${name}". Choose another name.` : null;
    });
}

/** A name like the graphic's that is not taken: `Lava`, or else `Lava 2`, `Lava 3`... */
export function freeGraphicName(name: string, taken: (name: string) => boolean): string {
    const base = isReservedTemplateName(name) ? 'Graphic' : name;
    let free = base;
    for (let i = 2; taken(free); i++) {
        free = `${base} ${i}`;
    }
    return free;
}
