import { choiceOf, mapChoices, mapFingerprint } from './previewedMap';
import { asRecord } from '../utils';
import type { ConfiguracionResuelta, OpcionesResolucion } from '../engine/snake-engine';

const map = (id: string | null, name?: string, general: object = {}) => ({ ...(name && { name }), ...(id && { _editor: { id } }), general });
const saved = (...maps: object[]) => ({ custom_maps: maps });

describe('The map of the preview image (spec: Map shown in the image)', () => {
  it('offers the first map, whichever it is, and each map', () => {
    const configuration = saved(map('a', 'Cave'), map('b'));
    expect(mapChoices(configuration, configuration)).toEqual([
      { key: '', label: 'First map', map: {}, index: 0 },
      { key: 'id:a', label: '1. Cave', map: { map_id: 'a' }, index: 0 },
      { key: 'id:b', label: '2. Map without a name', map: { map_id: 'b' }, index: 1 }
    ]);
    expect(mapChoices({}, {}).map(({ label }) => label)).toEqual(['First map']);
  });

  it('follows a map to another place and name', () => {
    const moved = saved(map('b', 'Other'), map('c'), map('a', 'Grotto'));
    expect(choiceOf(mapChoices(moved, moved), { map_id: 'a' })).toMatchObject({ label: '3. Grotto', index: 2 });
  });

  it('is the first map without a choice, or once the chosen one is deleted', () => {
    const choices = mapChoices(saved(map('b')), saved(map('b')));
    for (const chosen of [{}, { map_id: 'a' }, { map_index: 4 }]) {
      expect(choiceOf(choices, chosen).key).toBe('');
    }
  });

  it('knows a map saved without an id by its place, until it is saved with one', () => {
    // the ids of the editor's configuration are new each time while the server has none
    const configuration = saved(map('new1', 'One'), map('new2', 'Two'));
    const before = mapChoices(configuration, saved(map(null, 'One'), map(null, 'Two')));
    expect(before[2]).toEqual({ key: 'index:1', label: '2. Two', map: { map_index: 1 }, index: 1 });
    expect(choiceOf(before, { map_index: 1 }).key).toBe('index:1');
    expect(choiceOf(mapChoices(configuration, configuration), { map_index: 1 }).key).toBe('id:new2');
  });
});

describe('The fingerprint of a map (spec: Notice of an outdated image)', () => {
  /** What the engine's resolver gives, without templates: the sections of the map and the global ones. */
  const resolve = (configuration: unknown, { mapa = 1, dispositivo }: OpcionesResolucion = {}): ConfiguracionResuelta => {
    expect(dispositivo).toBe('desktop');
    const { custom_maps = [], general_configurations = {} } = configuration as { custom_maps?: unknown[]; general_configurations?: object };
    const found = custom_maps[mapa - 1];
    return { general_configurations, custom_map: found === undefined ? null : { general: asRecord(asRecord(found)['general']) } };
  };
  const cave = map('a', 'Cave', { walls: { a: 1, b: [1, 2] } });
  const other = map('b', 'Other', { game_speed: 3 });
  const of = (configuration: object, index = 0) => mapFingerprint(resolve, configuration, index);

  it('is a SHA-256, the same for the same map', async () => {
    const first = await of(saved(cave, other));
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    await expect(of(saved(structuredClone(cave), other))).resolves.toBe(first);
  });

  it('does not change with the order of the keys, the editor\'s data, or another map', async () => {
    const first = await of(saved(cave, other));
    const same = map('z', 'Cave', { _editor: { x: 1 }, unset: undefined, walls: { b: [1, 2], a: 1 } });
    await expect(of(saved(same, map('b', 'Other', { game_speed: 9 })))).resolves.toBe(first);
  });

  it('changes with the map, the order of a list, the global sections, or another first map', async () => {
    const first = await of(saved(cave, other));
    const changed = [
      saved(map('a', 'Cave', { walls: { a: 2, b: [1, 2] } }), other),
      saved(map('a', 'Cave', { walls: { a: 1, b: [2, 1] } }), other),
      { ...saved(cave, other), general_configurations: { general: { lives: 2 } } },
      saved(other, cave),
    ];
    for (const configuration of changed) {
      await expect(of(configuration)).resolves.not.toBe(first);
    }
  });

  it('exists for an adventure without maps', async () => {
    await expect(of({})).resolves.toMatch(/^[0-9a-f]{64}$/);
  });
});
