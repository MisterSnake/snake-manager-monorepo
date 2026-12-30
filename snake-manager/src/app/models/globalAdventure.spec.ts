import { eDirection } from '../enums/eDirection';
import { Coordinates } from './coordinates';
import { FruitData } from './FruitData';
import { GlobalAdventure } from './globalAdventure';
import { ItemOnEat } from './itemBehaviour';
import { WallParameters } from './wallsParameters';
import { withoutSectionIds } from '../../testing/section-ids';

/**
 * Load then save, with no edits in between. The snapshot was recorded before the JSON boundary moved from `any` to
 * `unknown`, so it guards that reading and writing the game JSON did not change. Its input only holds keys the editor
 * models; the specs for the other keys are below.
 */
describe('GlobalAdventure round trip', () => {
  function roundTrip(configuration: unknown): object {
    const adventure = new GlobalAdventure();
    adventure.loadConfiguration(configuration);
    return withoutSectionIds(adventure.getSnakeParams());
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
  const save = (adventure: GlobalAdventure) => withoutSectionIds(adventure.getSnakeParams()) as Saved;

  /** Only what these specs read. */
  interface Saved {
    general_configurations?: Record<string, unknown>;
    custom_maps?: Record<string, Record<string, unknown> | undefined>[];
  }

  it('keeps map events and conditions, with the edited value', () => {
    const fruit = { x: 1, y: 2, on_eat: { set_conditions: [] }, conditions: { is_not_true: 'door' } };
    const adventure = load({ custom_maps: [{ general: { game_speed: 9, on_start: onStart, walls: grid(), fruit_list: [fruit] } }] });

    adventure.mapList![0].parametersGeneral!.gameSpeed = 20;

    expect(save(adventure).custom_maps![0].general).toEqual({ game_speed: 20, on_start: onStart, walls: grid(), fruit_list: [fruit] });
  });

  it('keeps graphics next to edited keys (spec: Graphics next to edited keys)', () => {
    const appearance = { snake: { color: 'green' } };
    const fruit = { x: 1, y: 2, graphic: { sprite: 'apple' } };
    const adventure = load({ custom_maps: [{ general: { game_speed: 9, appearance, walls: grid(), fruit_list: [fruit] } }] });
    const map = adventure.mapList![0].parametersGeneral!;

    map.gameSpeed = 20;
    // the item's score is edited in place, as the item panel does
    const [item] = map.walls!.fruitList;
    item.onEat ??= new ItemOnEat();
    item.onEat.addScore = 30;

    expect(save(adventure).custom_maps![0].general).toEqual({
      game_speed: 20, appearance, walls: grid(), fruit_list: [{ ...fruit, on_eat: { add_score: 30 } }]
    });
  });

  it('keeps global keys, with the edited value (spec: Global keys)', () => {
    const general = { difficulty: 1, appearance: { background: 'night' }, future_option: { a: [1, 2] } };
    const adventure = load({ general_configurations: { general, unknown_device: { a: 1 } } });

    adventure.generalGlobalConfiguration!.difficulty = 3;

    expect(save(adventure).general_configurations).toEqual({ general: { ...general, difficulty: 3 }, unknown_device: { a: 1 } });
  });

  it('keeps the colour formulas of every place (spec: color-formulas)', () => {
    const steps = { darken: { color: '{{map_base_color}}', quantity: 80 } };
    const general = {
      base_color: { rotate_hue: { color: { red: { multiply: ['{{map_current_level}}', 9] }, green: 1, blue: 2 }, degrees: 30 } }, background_base_color: steps,
      appearance: {
        graphic_defaults: { snake: { head: { default_graphic: { color: steps, eyes_color: '{{map_base_color}}' } } } },
        graphic_styles: { spheres: { light_colors: [{ color: steps, intensity: 5 }, { red: 1, intensity: 6 }] }, walls: { color: { saturate: { color: '{{cell_generated_color}}', quantity: -40 } } } }
      }
    };
    const configuration = { general_configurations: { general }, custom_maps: [{ name: 'a', general: { background_base_color: '{{map_base_color}}' } }] };
    expect(save(load(configuration))).toEqual(configuration);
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

  it('saves template uses in modelled keys unchanged, in every model', () => {
    const t = (name: string) => ({ template: name });
    const configuration = {
      general_configurations: {
        general: { game_speed: t('speed'), difficulty: 1, dimensions: { size_x: t('width'), size_y: 20 }, finish_game_when: { quantity_maps: t('maps') } },
        desktop: { finish_game_when: { base_template: 'finish' } }
      },
      custom_maps: [{
        name: t('title'),
        general: {
          fruit_required: t('required'),
          simultaneous_fruits: { min: 1, max: t('most') },
          on_die: { reset_item_list: t('reset') },
          walls: grid(),
          snake: { head: { x: 1, y: t('row') }, tail: [{ x: 3 }] },
          fruit_list: [{ x: t('column'), y: 2 }, { x: { from: 1, to: t('end') }, y: 0 }, { template: { template_name: 'golden', points: 50 }, x: 7 }],
          enemy_details: {
            quantities: { normal: t('enemies'), erratic: { min: t('few') } },
            enemy_definitions: {
              normal: [{ x: 2, y: 3, direction: t('facing'), difficulty_use: true }, { x: t('column'), y: 1, direction: 'up' }],
              erratic: t('erratic')
            }
          }
        },
        desktop: { dimensions: t('size'), enemy_details: t('details') },
        mobile: { game_speed: { t_complement: [t('speed')], a: 1 }, fruit_list: { t_random_order: [{ x: 1, y: 1 }] } }
      }, {
        general: { walls: t('grid'), snake: { head: { x: 1, y: 1 } }, fruit_list: t('items') }
      }, {
        general: { walls: grid(), fruit_list: t('items'), snake: t('snake') }
      }]
    };

    expect(save(load(configuration))).toEqual(configuration);
    expect(save(load({ custom_maps: { t_random_order: [{ name: 'a' }] } }))).toEqual({ custom_maps: { t_random_order: [{ name: 'a' }] } });
  });

  it('keeps a templated game speed when another value is edited (spec: Templated game speed)', () => {
    const adventure = load({ custom_maps: [{ general: { game_speed: { template: 'speed' }, fruit_required: 3 } }] });
    const map = adventure.mapList![0].parametersGeneral!;

    map.fruitRequired!.value1 = map.fruitRequired!.value2 = 8;

    expect(map.isTemplated('game_speed')).toBe(true);
    expect(save(adventure).custom_maps![0].general).toEqual({ game_speed: { template: 'speed' }, fruit_required: 8 });
  });

  it('keeps a templated enemy direction when another enemy moves (spec: Templated value in a nested model)', () => {
    const adventure = load({
      custom_maps: [{
        general: {
          walls: grid(),
          enemy_details: { enemy_definitions: { normal: [{ x: 1, y: 1, direction: { template: 'facing' } }, { x: 3, y: 3, direction: 'up' }] } }
        }
      }]
    });
    const enemies = adventure.mapList![0].parametersGeneral!.enemyDefinitions!.normalEnemyList!.enemyList;

    enemies[1].coordinates = new Coordinates(4, 2);
    // selecting the enemy on the board shows its direction again: the template stays
    enemies[0].direction = eDirection.up;

    expect(save(adventure).custom_maps![0].general!.enemy_details).toEqual({
      enemy_definitions: { normal: [{ x: 1, y: 1, direction: { template: 'facing' }, difficulty_use: true }, { x: 2, y: 4, direction: 'up', difficulty_use: true }] }
    });
  });

  it('replaces a template with what the author draws', () => {
    const adventure = load({ custom_maps: [{ general: { walls: grid(), fruit_list: { template: 'items' }, snake: { template: 'snake' } } }] });
    const walls = adventure.mapList![0].parametersGeneral!.walls!;

    walls.fruitList = [];
    expect(save(adventure).custom_maps![0].general).toMatchObject({ fruit_list: { template: 'items' }, snake: { template: 'snake' } });

    walls.fruitList = [new FruitData(1, 1)];
    walls.snake = [new Coordinates(1, 1)];
    expect(save(adventure).custom_maps![0].general).toMatchObject({ fruit_list: [{ x: 1, y: 1 }], snake: { head: { x: 1, y: 1 } } });
  });

  it('keeps board keys of a section without walls until a board is created there', () => {
    const adventure = load({ custom_maps: [{ mobile: { fruit_list: [{ x: 1, y: 1 }], snake: { template: 'snake' } } }] });
    const mobile = adventure.mapList![0].parametersMobile!;
    expect(save(adventure).custom_maps![0].mobile).toEqual({ fruit_list: [{ x: 1, y: 1 }], snake: { template: 'snake' } });

    mobile.walls = new WallParameters();
    mobile.walls.walls = grid();

    expect(save(adventure).custom_maps![0].mobile).toEqual({ walls: grid() });
  });

  it('does not share objects with the loaded configuration', () => {
    const configuration = { custom_maps: [{ general: { on_start: { a: 1 } } }] };
    const saved = save(load(configuration));

    configuration.custom_maps[0].general.on_start.a = 2;

    expect(saved.custom_maps![0].general).toEqual({ on_start: { a: 1 } });
  });
});
