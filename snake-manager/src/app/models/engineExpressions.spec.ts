import { GlobalAdventure } from './globalAdventure';

describe('Engine variables and calculations in numeric fields', () => {
  const level = '{{map_current_level}}';
  const calc = { add: ['{{map_x_dimension}}', -1] };
  const times = { multiply: [level, 3] };
  const negative = { minus: level };
  const grid = () => Array.from({ length: 5 }, () => [0, 0, 0, 0, 0]);
  const SECTION = '00000000-0000-4000-8000-000000000000';

  const shared = {
    game_speed: level, snake: { size: level }, fruit_required: times, simultaneous_fruits: { min: level, max: 3 },
    limit_item_quantity: { max: calc }, default_strategy_item_fail: { retry: level, margin: calc },
    minimum_wall_percentage: level, minimum_fruit_required: times, minimum_normal_enemy_required: level,
    minimum_random_enemy_required: negative, wall_estimated_difficulty: level, normal_enemy_estimated_difficulty: level,
    random_enemy_estimated_difficulty: level, fruit_capture_estimated_difficulty: level,
    simultaneous_fruit_estimated_difficulty_decrease: level, walls_appearance_probability: level,
    normal_enemy_appearance_probability: level, random_enemy_appearance_probability: level,
    necessary_fruit_appearance_probability: level, color_variation: level, base_color: { red: level, green: 2 }
  };

  const configuration = {
    general_configurations: {
      _editor: { id: SECTION },
      general: {
        ...shared, difficulty: level, lives: times, finish_game_when: { quantity_maps: level },
        base_difficulty_index: level, difficulty_increase_per_level_index: times, dimensions: { size_x: level, size_y: 20 },
        enemy_details: { quantities: { normal: level, erratic: { min: 1, max: calc } } }
      }
    },
    custom_maps: [
      {
        name: 'calculated', _editor: { id: SECTION },
        general: { ...shared, difficulty_index: times, dimensions: { size_x: level, size_y: 20 } }
      },
      {
        name: 'board', _editor: { id: SECTION },
        general: {
          walls: grid(),
          snake: { head: { x: calc, y: 1, direction: 'left' }, tail: [{ x: level }] },
          enemy_details: { enemy_definitions: { normal: [{ x: calc, y: 1, direction: 'up' }] } },
          fruit_list: [
            {
              x: calc, y: { from: level, to: 3 }, fail: { expand: level },
              conditions: { verify_range: { value: '{{current_player_score}}', min: 100, max: times } },
              on_put: { discount_item: level },
              on_eat: {
                add_score: times, add_to_fruit_count: level, grow_snake: calc, enable_repeat: { quantity: level, delay: 0 },
                set_conditions: [{ global_condition_name: 'a', set_value: { add_to_value: level } }]
              }
            },
            { x: level, y: negative, conditions: { compare_equal: ['{{current_player_score}}', 100] } },
            { x: 1, y: 1, conditions: '{{game_is_mobile}}' }
          ]
        }
      }
    ]
  };

  it('saves every one unchanged', () => {
    const adventure = new GlobalAdventure();
    adventure.loadConfiguration(structuredClone(configuration));

    expect(adventure.getSnakeParams()).toEqual(configuration);
  });
});

describe('Calculation operations of engine 1.6.0 in numeric fields', () => {
  const level = '{{map_current_level}}';
  const width = '{{map_x_dimension}}';
  const SECTION = '00000000-0000-4000-8000-000000000000';
  const byDevice = { if: { when: '{{game_is_mobile}}', then: 28, else: 21 } };
  const between = { clamp: { value: { multiply: [level, 2] }, min: 3, max: 12 } };
  const rescaled = { map_range: { value: level, from: [1, 10], to: [18, 28] } };
  const grid = () => Array.from({ length: 5 }, () => [0, 0, 0, 0, 0]);

  const configuration = {
    general_configurations: {
      _editor: { id: SECTION },
      general: {
        game_speed: rescaled, difficulty: { abs: { add: [level, -3] } }, lives: { round: { multiply: [level, 0.5] } },
        snake: { size: { ceil: { multiply: [level, 0.5] } } }, fruit_required: between,
        simultaneous_fruits: { min: { lowest: [level, 3] }, max: { highest: [2, level] } },
        dimensions: { size_x: { floor: { multiply: [level, 2.5] } }, size_y: { pow: { base: 2, exponent: 4 } } },
        enemy_details: { quantities: { normal: { mod: { value: level, divisor: 3 } }, erratic: { min: 1, max: between } } },
        default_strategy_item_fail: { retry: byDevice, margin: { pow: { base: level, exponent: 2 } } },
        walls_appearance_probability: { clamp: { value: level, min: 0, max: 100 } },
        base_color: { red: { map_range: { value: level, from: [1, 5], to: [0, 255] } }, green: 2 }
      }
    },
    custom_maps: [
      { name: 'by device', _editor: { id: SECTION }, general: { game_speed: byDevice, fruit_required: byDevice } },
      {
        name: 'board', _editor: { id: SECTION },
        general: {
          walls: grid(),
          snake: { head: { x: { floor: { multiply: [width, 0.5] } }, y: 1, direction: 'left' }, tail: [{ x: { mod: { value: level, divisor: 5 } } }] },
          fruit_list: [
            {
              x: { if: { when: { and: [{ is_not_true: '{{game_is_mobile}}' }, { verify_range: { value: level, min: 2 } }] }, then: 1, else: 2 } },
              y: { from: { round: 1.5 }, to: { abs: -3 } },
              conditions: { verify_range: { value: '{{current_player_score}}', min: { lowest: [100, { multiply: [level, 30] }] } } },
              on_put: { discount_item: between },
              on_eat: { add_score: between, set_conditions: [{ global_condition_name: 'a', set_value: { add_to_value: rescaled } }] }
            }
          ]
        }
      }
    ]
  };

  it('saves every one unchanged', () => {
    const adventure = new GlobalAdventure();
    adventure.loadConfiguration(structuredClone(configuration));

    expect(adventure.getSnakeParams()).toEqual(configuration);
  });

  it('saves an operation with a shape the game does not accept unchanged', () => {
    const odd = {
      general_configurations: { _editor: { id: SECTION } },
      custom_maps: [{ name: 'odd', _editor: { id: SECTION }, general: {
        game_speed: { add: [{ clamp: { value: 1, min: 0 } }, 2] },
        fruit_required: { if: { when: { global_condition_name: 'door' }, then: 1, else: 2 } },
        simultaneous_fruits: { min: { add: [{ lowest: [3] }, 1] } }
      } }]
    };
    const adventure = new GlobalAdventure();
    adventure.loadConfiguration(structuredClone(odd));

    expect(adventure.getSnakeParams()).toEqual(odd);
  });
});
