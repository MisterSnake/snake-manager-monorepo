/** An adventure as the API sends it (snake-api/models/adventure.js). */
export interface AdventureDto {
    _id: string;
    name: string;
    description?: string;
    /** ISO date string. */
    date: string;
    ready: boolean;
    /** The game JSON: open-ended, read through GlobalAdventure.chargeConfiguration. */
    configuration?: unknown;
    /** Only sent to the owner. */
    userId?: string;
}

/** The fields a PATCH applies; the API drops any other. */
export type AdventureUpdate = Partial<Pick<AdventureDto, 'name' | 'description' | 'configuration' | 'ready'>>;
