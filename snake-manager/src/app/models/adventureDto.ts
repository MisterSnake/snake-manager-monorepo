/** The most preview images that an adventure can have. */
export const MAX_PREVIEW_IMAGES = 5;

/** A preview image of an adventure: which map it is of (neither for the first one) and what the map was like. */
export interface PreviewImageInfo {
    /** New for each image. */
    version: string;
    /** The map's `_editor.id`. */
    map_id?: string;
    /** The map's place, from 0, for one saved without an id. */
    map_index?: number;
    fingerprint: string;
}

/** An adventure as the API sends it (snake-api/models/adventure.js). */
export interface AdventureDto {
    _id: string;
    name: string;
    description?: string;
    /** ISO date string. */
    date: string;
    ready: boolean;
    /** The game JSON: open-ended, read through GlobalAdventure.loadConfiguration. */
    configuration?: unknown;
    /** Only sent to the owner. */
    userId?: string;
    /** Its preview images, the cover first. Only sent to the owner, and not in the lists. */
    previews?: PreviewImageInfo[];
    /** Only in the lists: the versions of its preview images, the cover first. */
    preview_versions?: string[];
}

/** The fields a PATCH applies; the API drops any other. */
export type AdventureUpdate = Partial<Pick<AdventureDto, 'name' | 'description' | 'configuration' | 'ready'>>;

/** A page of published adventures (GET /adventures). The items carry no configuration. */
export interface AdventurePage {
    items: AdventureDto[];
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}
