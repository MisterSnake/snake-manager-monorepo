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
