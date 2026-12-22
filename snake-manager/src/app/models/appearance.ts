import { JsonObject, asRecord } from '../utils';

/** How often the game places each kind of thing on a generated map, as a percentage. */
export const APPEARANCE_KEYS = [
    'walls_appearance_probability', 'normal_enemy_appearance_probability', 'random_enemy_appearance_probability',
    'necessary_fruit_appearance_probability'
] as const;

/** How the warnings about a sum of 0 end. The game would ignore the four and use 100 for each. */
export const ALL_ZERO = 'the four appearance percentages are 0. Set at least one above 0.';
const PROFILE_KEYS = ['template', 'user_template', 'public_template', 'inner_template'];

/**
 * The sum of the four appearance percentages in effect, given the sections in the order the game reads them: each one
 * is taken from the first section that sets it, and counts as 100 when none does. Null when one in effect is not a
 * number (a template or a calculation decides it).
 */
export function effectiveAppearance(sections: readonly JsonObject[]): number | null {
    let total = 0;
    for (const key of APPEARANCE_KEYS) {
        const value = sections.find(section => section[key] !== undefined)?.[key] ?? 100;
        if (typeof value !== 'number') {
            return null;
        }
        total += value;
    }
    return total;
}

/** A map (its index; null in an adventure without maps) on a device. */
export interface AppearancePlace {
    mapIndex: number | null;
    device: 'desktop' | 'mobile';
}

/** A section of the configuration: a map's (by index) or a global one (null). */
export interface SectionPlace {
    mapIndex: number | null;
    device: 'general' | 'desktop' | 'mobile';
}

/** Where the four percentages in effect add up to 0. A section with a profile that does not set one may get it there. */
function zeroPlaces(general: JsonObject, maps: readonly JsonObject[]): AppearancePlace[] {
    const places: AppearancePlace[] = [];
    (maps.length === 0 ? [null] : maps).forEach((map, index) => {
        for (const device of ['desktop', 'mobile'] as const) {
            const sections = [map?.[device], map?.['general'], general[device], general['general']].map(asRecord);
            const known = APPEARANCE_KEYS.every(key => {
                const first = sections.find(section => section[key] !== undefined || PROFILE_KEYS.some(k => section[k] !== undefined));
                return first === undefined || first[key] !== undefined;
            });
            if (known && effectiveAppearance(sections) === 0) {
                places.push({ mapIndex: map === null ? null : index, device });
            }
        }
    });
    return places;
}

/**
 * The places that stop a section from being saved: those left at 0 by replacing its appearance percentages (and its
 * profile) with `edited`. A place already at 0 as saved only counts when the section sets one of the four, so a section
 * that has nothing to do with it can still be saved.
 */
export function blockedAppearance(configuration: unknown, place: SectionPlace, edited: JsonObject): AppearancePlace[] {
    const root = asRecord(configuration);
    const general = asRecord(root['general_configurations']);
    const list = root['custom_maps'];
    const maps: JsonObject[] = (Array.isArray(list) ? list : []).map(asRecord);
    const { mapIndex, device } = place;
    const level = mapIndex === null ? general : maps[mapIndex] ?? {};
    const replaced = [...APPEARANCE_KEYS, ...PROFILE_KEYS] as readonly string[];
    const kept = Object.fromEntries(Object.entries(asRecord(level[device])).filter(([key]) => !replaced.includes(key)));
    const newLevel = { ...level, [device]: { ...kept, ...edited } };
    const newMaps = [...maps];
    if (mapIndex !== null) {
        newMaps[mapIndex] = newLevel;
    }
    const before = new Set(zeroPlaces(general, maps).map(zero => `${zero.mapIndex} ${zero.device}`));
    const sets = APPEARANCE_KEYS.some(key => edited[key] !== undefined);
    return zeroPlaces(mapIndex === null ? newLevel : general, newMaps).filter(zero => {
        const applies = (mapIndex === null || zero.mapIndex === mapIndex) && (device === 'general' || zero.device === device);
        return !before.has(`${zero.mapIndex} ${zero.device}`) || (applies && sets);
    });
}
