import { JsonObject, asRecord } from '../utils';

export interface MapTestConfiguration {
  configuration: JsonObject;
  options: { mapa: number; singleMap: true };
}

/**
 * The adventure reduced to one map, placed so that it plays as `level`: the game plays `custom_maps[level - 1]` as
 * that level, and a single-map game never reaches the empty maps before it. The general configuration is kept, so
 * the map inherits it as in a full game. `adventure` is the editor's current JSON, which is not changed.
 */
export function buildMapTestConfiguration(adventure: object, mapIndex: number, level: number): MapTestConfiguration {
  const configuration = asRecord(structuredClone(adventure));
  const maps = Array.isArray(configuration.custom_maps) ? configuration.custom_maps : [];
  configuration.custom_maps = [...Array.from({ length: level - 1 }, () => ({})), maps[mapIndex]];
  return { configuration, options: { mapa: level, singleMap: true } };
}
