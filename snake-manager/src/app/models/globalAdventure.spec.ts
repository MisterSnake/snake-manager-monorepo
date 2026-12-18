import { GlobalAdventure } from './globalAdventure';

/**
 * Load then save, with no edits in between. The snapshot was recorded before the JSON boundary moved from `any` to
 * `unknown`, so it guards that reading and writing the game JSON did not change. Its input only holds keys the editor
 * models; the specs for the other keys are below.
 */
describe('GlobalAdventure round trip', () => {
  function roundTrip(configuration: unknown): object {
    const adventure = new GlobalAdventure();
    adventure.loadConfiguration(configuration);
    return adventure.getSnakeParams();
  }

  const grid = Array.from({ length: 5 }, () => new Array(6).fill(0));
  grid[0][5] = 1;
  grid[4][0] = 2;

  const configuration = {
    general_configurations: {
      general: { finish_game_when: { quantity_maps: 3 }, game_speed: 12, difficulty: 2, dimensions: { size_x: 30, size_y: 20 } },
      desktop: { game_speed: 15 },
      mobile: { dimensions: { size_x: 18 } }
    },
    custom_maps: [
      {
        name: 'walls map',
        general: {
          game_speed: 9,
          simultaneous_fruits: { min: 1, max: 3, _editor: { board_sync: true } },
          fruit_required: 7,
          on_die: { reset_required_items_quantity: true, reset_item_list: false },
          walls: grid,
          snake: { head: { x: 1, y: 1 }, tail: [{ x: 3 }, { y: 3 }] },
          fruit_list: [{ x: 2, y: 2 }, { x: { from: 1, to: 4 }, y: 0 }, {}, { x: { from: 5, to: 1 }, y: { to: 3 } }],
          enemy_details: {
            quantities: { normal: { min: 1 }, erratic: 2 },
            enemy_definitions: {
              normal: [{ x: 2, y: 3, direction: 'up' }, { x: 1, y: 1 }],
              erratic: [{ x: 4, y: 2, direction: 'left' }]
            }
          }
        },
        desktop: { dimensions: { size_x: 25, size_y: 15 }, fruit_required: { max: 4 } },
        mobile: null
      },
      null,
      { name: 'empty map' },
      { general: { dimensions: 5, on_die: {} } }
    ]
  };

  it('writes back what it read', () => {
    expect(roundTrip(configuration)).toMatchSnapshot();
  });

  it('reads anything that is not an object as an empty configuration', () => {
    expect(roundTrip('{}')).toEqual({});
    expect(roundTrip(null)).toEqual({});
    expect(roundTrip(42)).toEqual({});
  });
});

describe('GlobalAdventure keys the editor does not model', () => {
  const grid = () => Array.from({ length: 5 }, () => new Array(6).fill(0));
  const onStart = { set_conditions: [{ global_condition_name: 'door', set_value: true }] };

  function load(configuration: unknown): GlobalAdventure {
    const adventure = new GlobalAdventure();
    adventure.loadConfiguration(configuration);
    return adventure;
  }
  const save = (adventure: GlobalAdventure) => adventure.getSnakeParams() as Saved;

  /** Only what these specs read. */
  interface Saved {
    general_configurations?: Record<string, unknown>;
    custom_maps?: Record<string, Record<string, unknown> | undefined>[];
  }

  it('keeps map events and conditions, with the edited value', () => {
    const fruit = { x: 1, y: 2, on_eat: { set_conditions: [] }, conditions: { is_true: 'door' } };
    const adventure = load({ custom_maps: [{ general: { game_speed: 9, on_start: onStart, walls: grid(), fruit_list: [fruit] } }] });

    adventure.mapList![0].parametersGeneral!.gameSpeed = 20;

    expect(save(adventure).custom_maps![0].general).toEqual({ game_speed: 20, on_start: onStart, walls: grid(), fruit_list: [fruit] });
  });

  it('keeps global keys, with the edited value', () => {
    const general = { difficulty: 1, lives: 2, define_templates: { bonus: { add: [1, 2] } } };
    const adventure = load({ general_configurations: { general, unknown_device: { a: 1 } } });

    adventure.generalGlobalConfiguration!.difficulty = 3;

    expect(save(adventure).general_configurations).toEqual({ general: { ...general, difficulty: 3 }, unknown_device: { a: 1 } });
  });

  it('keeps unknown top-level and map-level keys', () => {
    const configuration = { version: 2, custom_maps: [{ name: 'a', on_finish: { a: 1 }, general: { game_speed: 9 } }] };

    expect(save(load(configuration))).toEqual(configuration);
  });

  it('keeps nested keys of the objects it models', () => {
    const configuration = {
      general_configurations: {
        general: { finish_game_when: { quantity_maps: 2, score: 10 }, dimensions: { size_x: 30, size_y: 20, wrap: true } }
      },
      custom_maps: [{
        name: 'a',
        general: {
          fruit_required: { min: 1, max: 1, a: 1 },
          simultaneous_fruits: { global_condition_name: 'keys' },
          on_die: { reset_item_list: true, message: 'x' },
          walls: grid(),
          snake: { head: { x: 1, y: 1, direction: 'left', color: 'red' }, tail: [{ x: 2 }], appearance: 'a' },
          fruit_list: [{ x: { from: 1, to: 4, a: 1 }, y: 0, color: 'red' }],
          enemy_details: {
            a: 1,
            quantities: { normal: 2, b: 2 },
            enemy_definitions: { normal: [{ x: 2, y: 3, direction: 'up', difficulty_use: true, speed: 3 }], erratic: [], c: 3 }
          }
        }
      }]
    };

    expect(save(load(configuration))).toEqual(configuration);
  });

  it('keeps a device section that only holds unknown keys', () => {
    const configuration = {
      general_configurations: { mobile: { appearance: { a: 1 } } },
      custom_maps: [{ name: 'a', desktop: { appearance: { walls: 'brick' } }, general: { enemy_details: { a: 1 } } }]
    };

    expect(save(load(configuration))).toEqual(configuration);
  });

  it('keeps the keys with their map when maps are reordered, and drops them with a removed map', () => {
    const adventure = load({ custom_maps: [{ name: 'A', general: { on_finish: { a: 1 } } }, { name: 'B' }] });

    adventure.mapList!.reverse();
    expect(save(adventure).custom_maps).toEqual([{ name: 'B' }, { name: 'A', general: { on_finish: { a: 1 } } }]);

    adventure.mapList!.pop();
    expect(save(adventure).custom_maps).toEqual([{ name: 'B' }]);
  });

  it('does not bring back a cleared value', () => {
    const adventure = load({ custom_maps: [{ general: { fruit_required: 7, game_speed: 9, a: 1 } }] });

    adventure.mapList![0].parametersGeneral!.fruitRequired = null;

    expect(save(adventure).custom_maps![0].general).toEqual({ game_speed: 9, a: 1 });
  });

  it('does not share objects with the loaded configuration', () => {
    const configuration = { custom_maps: [{ general: { on_start: { a: 1 } } }] };
    const saved = save(load(configuration));

    configuration.custom_maps[0].general.on_start.a = 2;

    expect(saved.custom_maps![0].general).toEqual({ on_start: { a: 1 } });
  });
});
