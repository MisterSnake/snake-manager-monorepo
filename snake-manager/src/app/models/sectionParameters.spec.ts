import { AdventureGlobalParameters } from './adventureGlobalParameters';
import { MapParameters } from './mapParameters';

describe('SectionParameters: one model for global and map sections', () => {
  const shared = {
    game_speed: 12,
    dimensions: { size_x: 30, size_y: 20 },
    fruit_required: { min: 2, max: 5 },
    simultaneous_fruits: 3,
    on_die: { reset_item_list: true },
    enemy_details: { quantities: { normal: 2 } }
  };

  it('reads the shared keys in both', () => {
    const global = new AdventureGlobalParameters();
    global.loadConfiguration(shared);
    const map = new MapParameters();
    map.loadConfiguration(shared);

    for (const section of [global, map]) {
      expect(section.gameSpeed).toBe(12);
      expect(section.fruitRequired?.value2).toBe(5);
      expect(section.simultaneousFruit?.value1).toBe(3);
      expect(section.onDieParameters?.resetItemList).toBe(true);
      expect(section.enemyDefinitions?.normalEnemy?.value1).toBe(2);
      expect(section.dimensions?.x).toBe(30);
      expect(section.extra).toEqual({});
      expect(section.getSnakeParams()).toEqual(shared);
    }
  });

  it('keeps the game-only keys global and the board per map', () => {
    const configuration = { difficulty: 2, finish_game_when: { quantity_maps: 3 }, walls: [[0, 0]], fruit_list: [{ x: 1, y: 0 }] };
    const global = new AdventureGlobalParameters();
    global.loadConfiguration(configuration);
    const map = new MapParameters();
    map.loadConfiguration(configuration);

    expect(global.difficulty).toBe(2);
    expect(global.extra).toEqual({ walls: [[0, 0]], fruit_list: [{ x: 1, y: 0 }] });
    expect(map.walls?.fruitList.length).toBe(1);
    expect(map.extra).toEqual({ difficulty: 2, finish_game_when: { quantity_maps: 3 } });
    expect(global.getSnakeParams()).toEqual(configuration);
    expect(map.getSnakeParams()).toEqual(configuration);
  });
});
