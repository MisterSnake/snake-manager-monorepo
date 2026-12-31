import type { SnakeEngine } from '../engine/engine-loader.service';
import { asRecord, isRecord, str } from '../utils';
import type { PreviewImageInfo } from './adventureDto';

/** Which map a preview image is of, as it is stored: by its id, by its place without one, or the first map (neither). */
export type PreviewedMap = Pick<PreviewImageInfo, 'map_id' | 'map_index'>;

/** A map that the author can choose for the preview image. */
export interface MapChoice {
  /** Unique in the list; '' for the first map, whichever it is. */
  key: string;
  label: string;
  map: PreviewedMap;
  /** Its place now, from 0. */
  index: number;
}

const FIRST_MAP: MapChoice = { key: '', label: 'First map', map: {}, index: 0 };

const mapsOf = (configuration: unknown): unknown[] => {
  const maps = asRecord(configuration)['custom_maps'];
  return Array.isArray(maps) ? maps : [];
};
const idOf = (map: unknown) => str(asRecord(asRecord(map)['_editor'])['id']);

/**
 * The first map, whichever it is, and each map of the saved configuration. The editor gives an id to a map that has
 * none, which is not known again until it is saved: `stored`, the configuration as the server has it, says which are.
 */
export function mapChoices(saved: object, stored: object): MapChoice[] {
  const known = new Set(mapsOf(stored).map(idOf));
  return [FIRST_MAP, ...mapsOf(saved).map((map, index): MapChoice => {
    const id = idOf(map);
    const name = str(asRecord(map)['name'])?.trim();
    const label = `${index + 1}. ${name ? name : 'Map without a name'}`;
    return id !== null && known.has(id)
      ? { key: `id:${id}`, label, map: { map_id: id }, index }
      : { key: `index:${index}`, label, map: { map_index: index }, index };
  })];
}

/** The choice a stored image is of; the first map when that map is no longer there. */
export function choiceOf(choices: readonly MapChoice[], { map_id, map_index }: PreviewedMap): MapChoice {
  const found = map_id !== undefined ? choices.find(choice => choice.map.map_id === map_id)
    : map_index !== undefined ? choices.find(choice => choice.key !== '' && choice.index === map_index)
    : undefined;
  return found ?? FIRST_MAP;
}

/** A copy with the keys in order and without what only the editor reads. */
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonical);
  }
  return !isRecord(value) ? value : Object.fromEntries(Object.keys(value).sort()
    .filter(key => key !== '_editor' && value[key] !== undefined)
    .map(key => [key, canonical(value[key])]));
}

/**
 * What a map (from 0) is like on desktop, with templates applied and with what it takes from the global sections, as a
 * SHA-256: another one means that the map has changed.
 */
export async function mapFingerprint(resolve: SnakeEngine['resolverConfiguracion'], expanded: object, index: number): Promise<string> {
  const text = JSON.stringify(canonical(resolve(expanded, { mapa: index + 1, dispositivo: 'desktop' })));
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}
