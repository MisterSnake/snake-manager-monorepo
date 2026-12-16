import { GlobalAdventure } from './globalAdventure';

/**
 * Load then save, with no edits in between. The snapshot was recorded before the JSON boundary moved from `any` to
 * `unknown`, so it guards that reading and writing the game JSON did not change. Unknown keys are dropped on save
 * (REVIEW-STATUS item 22); the snapshot records that too.
 */
describe('GlobalAdventure round trip', () => {
  function roundTrip(configuration: unknown): object {
    const adventure = new GlobalAdventure();
    adventure.chargeConfiguration(configuration);
    return adventure.getSnakeParams();
  }

  const grid = Array.from({ length: 5 }, () => new Array(6).fill(0));
  grid[0][5] = 1;
  grid[4][0] = 2;

  const configuration = {
    unknown_top_level_key: true,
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
          },
          unknown_map_key: 'dropped'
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
