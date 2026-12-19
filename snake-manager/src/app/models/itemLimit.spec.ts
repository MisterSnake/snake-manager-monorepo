import { ItemLimit } from './itemLimit';
import { MapParameters } from './mapParameters';

describe('ItemLimit (limit_item_quantity)', () => {
  function load(value: unknown): ItemLimit {
    const limit = new ItemLimit();
    limit.loadConfiguration(value);
    return limit;
  }

  it('saves every form the game reads unchanged when it is not edited', () => {
    const forms = [7, true, false, { max: 5 }, { max: true }, { max: false }, { use_weight: true }, { max: 3, use_weight: true, a: 1 }];
    for (const form of forms) {
      expect(load(form).getSnakeParams()).toEqual(form);
    }
  });

  it('reads the mode, the maximum and the weight of each form', () => {
    const read = (value: unknown) => { const l = load(value); return [l.mode, l.mode === 'maximum' ? l.maximum : null, l.useWeight]; };
    expect(read(7)).toEqual(['maximum', 7, false]);
    expect(read(true)).toEqual(['automatic', null, false]);
    expect(read(false)).toEqual(['none', null, false]);
    expect(read({ max: 5 })).toEqual(['maximum', 5, false]);
    expect(read({ max: true })).toEqual(['automatic', null, false]);
    // on its own, counting by weight turns the automatic limit on
    expect(read({ use_weight: true })).toEqual(['automatic', null, true]);
  });

  it('saves a maximum with weight as {max, use_weight} (spec: Maximum with weight)', () => {
    const limit = new ItemLimit();
    limit.mode = 'maximum';
    limit.maximum = 12;
    limit.useWeight = true;

    expect(limit.getSnakeParams()).toEqual({ max: 12, use_weight: true });
  });

  it('saves the automatic limit without weight as true (spec: Automatic limit)', () => {
    const limit = load({ max: 4 });
    limit.mode = 'automatic';

    expect(limit.getSnakeParams()).toBe(true);
  });

  it('saves an edited value in the shortest form, keeping unknown keys', () => {
    const limit = load({ max: true, a: 1 });
    limit.mode = 'none';
    expect(limit.getSnakeParams()).toEqual({ max: false, a: 1 });

    const plain = load(true);
    plain.mode = 'maximum';
    plain.maximum = 9;
    expect(plain.getSnakeParams()).toBe(9);
    plain.useWeight = true;
    plain.mode = 'automatic';
    expect(plain.getSnakeParams()).toEqual({ use_weight: true });
    plain.mode = 'none';
    // weight means nothing without a limit
    expect(plain.getSnakeParams()).toBe(false);
  });

  it('is kept raw by the section when it holds a template use, and dropped when cleared', () => {
    const templated = new MapParameters();
    templated.loadConfiguration({ limit_item_quantity: { max: { template: 'most' } } });
    expect(templated.itemLimit).toBeNull();
    expect(templated.getSnakeParams()).toEqual({ limit_item_quantity: { max: { template: 'most' } } });

    const map = new MapParameters();
    map.loadConfiguration({ limit_item_quantity: { max: true }, game_speed: 3 });
    expect(map.itemLimit?.mode).toBe('automatic');
    map.itemLimit = null;
    expect(map.getSnakeParams()).toEqual({ game_speed: 3 });
  });
});
