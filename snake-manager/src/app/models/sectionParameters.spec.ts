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

  it('reads and writes lives in a global section, and leaves them out when empty (spec: Setting lives)', () => {
    const global = new AdventureGlobalParameters();
    global.loadConfiguration({ lives: 2, difficulty: 1 });
    expect(global.lives).toBe(2);

    global.lives = 3;
    expect(global.getSnakeParams()).toEqual({ lives: 3, difficulty: 1 });

    global.lives = null;
    expect(global.getSnakeParams()).toEqual({ difficulty: 1 });
  });

  describe('generation settings', () => {
    const shared = { minimum_wall_percentage: 20, wall_estimated_difficulty: 150, walls_appearance_probability: 0, color_variation: 55, base_color: { red: 200, alpha: 1 } };

    it('loads, saves and clears them in both levels', () => {
      for (const section of [new AdventureGlobalParameters(), new MapParameters()]) {
        section.loadConfiguration(shared);
        expect(section.generation.minimum_wall_percentage).toBe(20);
        expect(section.extra).toEqual({});
        expect(section.getSnakeParams()).toEqual(shared);

        section.generation = {};
        section.baseColor = null;
        expect(section.getSnakeParams()).toBeNull();
      }
    });

    it('reads the indexes only at their level', () => {
      const indexes = { base_difficulty_index: 1000, difficulty_increase_per_level_index: 400, difficulty_index: 5000 };
      const global = new AdventureGlobalParameters();
      global.loadConfiguration(indexes);
      const map = new MapParameters();
      map.loadConfiguration(indexes);

      expect(global.generation).toEqual({ base_difficulty_index: 1000, difficulty_increase_per_level_index: 400 });
      expect(map.generation).toEqual({ difficulty_index: 5000 });
      expect(global.getSnakeParams()).toEqual(indexes);
      expect(map.getSnakeParams()).toEqual(indexes);
    });

    it('keeps templated values, calculations and values of another type unchanged', () => {
      const kept = {
        color_variation: { template: 'variation' }, walls_appearance_probability: '{{map_current_level}}',
        minimum_fruit_required: 'many', base_color: { template: 'red' }
      };
      const map = new MapParameters();
      map.loadConfiguration(kept);

      expect(map.generation).toEqual({});
      expect(map.baseColor).toBeNull();
      expect(map.getSnakeParams()).toEqual(kept);
      map.clearKept('walls_appearance_probability');
      expect(map.getSnakeParams()).not.toHaveProperty('walls_appearance_probability');
    });
  });

  describe('snake size', () => {
    const grid = () => Array.from({ length: 10 }, () => new Array(10).fill(0));

    it('adds the size to a snake drawn on the board, keeping its head and tail (spec: Size next to a drawn snake)', () => {
      const snake = { head: { x: 1, y: 1, direction: 'left', color: 'red' }, tail: [{ x: 3 }] };
      const map = new MapParameters();
      map.loadConfiguration({ walls: grid(), snake });
      expect(map.snakeSize).toBeNull();

      map.snakeSize = 6;
      expect(map.getSnakeParams()).toEqual({ walls: grid(), snake: { ...snake, size: 6 } });

      map.snakeSize = null;
      expect(map.getSnakeParams()).toEqual({ walls: grid(), snake });
    });

    it('keeps the size when the drawn snake is removed or redrawn', () => {
      const map = new MapParameters();
      map.loadConfiguration({ walls: grid(), snake: { size: 3, head: { x: 1, y: 1 }, tail: [{ x: 3 }] } });
      expect(map.snakeSize).toBe(3);

      map.walls!.snake = [];
      expect(map.getSnakeParams()).toEqual({ walls: grid(), snake: { size: 3 } });

      map.snakeSize = null;
      expect(map.getSnakeParams()).toEqual({ walls: grid() });
    });

    it('reads and writes the size globally and on a map without walls, keeping the other snake keys', () => {
      const global = new AdventureGlobalParameters();
      global.loadConfiguration({ snake: { size: 4, appearance: 'a' } });
      const map = new MapParameters();
      map.loadConfiguration({ dimensions: { size_x: 30, size_y: 20 }, snake: { size: 4, head: { x: 1, y: 1 } } });

      global.snakeSize = 5;
      map.snakeSize = 5;

      expect(global.getSnakeParams()).toEqual({ snake: { size: 5, appearance: 'a' } });
      expect(map.getSnakeParams()).toEqual({ dimensions: { size_x: 30, size_y: 20 }, snake: { size: 5, head: { x: 1, y: 1 } } });
    });

    it('drops a head and tail without walls when the author removes the board', () => {
      const map = new MapParameters();
      map.loadConfiguration({ walls: grid(), snake: { size: 4, head: { x: 1, y: 1 }, tail: [{ x: 3 }] } });

      map.walls = null;

      expect(map.getSnakeParams()).toEqual({ snake: { size: 4 } });
    });

    it('shows a templated size or snake as set by a template and saves it unchanged', () => {
      const sized = new MapParameters();
      sized.loadConfiguration({ walls: grid(), snake: { size: { template: 'length' }, head: { x: 1, y: 1 }, tail: [{ x: 3 }] } });
      const whole = new AdventureGlobalParameters();
      whole.loadConfiguration({ snake: { template: 'snake' } });

      expect(sized.snakeSizeTemplate).toEqual({ template: 'length' });
      expect(whole.snakeSizeTemplate).toEqual({ template: 'snake' });
      // the board writes the head's direction
      expect(sized.getSnakeParams()).toEqual({ walls: grid(), snake: { size: { template: 'length' }, head: { x: 1, y: 1, direction: 'left' }, tail: [{ x: 3 }] } });
      expect(whole.getSnakeParams()).toEqual({ snake: { template: 'snake' } });
    });
  });

  it('keeps the game-only keys global and the board per map', () => {
    const configuration = { difficulty: 2, lives: 3, finish_game_when: { quantity_maps: 3 }, walls: [[0, 0]], fruit_list: [{ x: 1, y: 0 }] };
    const global = new AdventureGlobalParameters();
    global.loadConfiguration(configuration);
    const map = new MapParameters();
    map.loadConfiguration(configuration);

    expect(global.difficulty).toBe(2);
    expect(global.extra).toEqual({ walls: [[0, 0]], fruit_list: [{ x: 1, y: 0 }] });
    expect(map.walls?.fruitList.length).toBe(1);
    expect(map.extra).toEqual({ difficulty: 2, lives: 3, finish_game_when: { quantity_maps: 3 } });
    expect(global.getSnakeParams()).toEqual(configuration);
    expect(map.getSnakeParams()).toEqual(configuration);
  });
});
