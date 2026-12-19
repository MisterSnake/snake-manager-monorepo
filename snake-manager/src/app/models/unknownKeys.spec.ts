import { eEnemyType } from '../enums/eEnemyType';
import { AdventureGlobalParameters } from './adventureGlobalParameters';
import { Dimensions } from './dimensions';
import { EnemyData } from './EnemyData';
import { EnemyDefinitions } from './enemyDefinitions';
import { FruitData } from './FruitData';
import { MapParameters } from './mapParameters';
import { MapRange } from './MapRange';
import { OnDieParameters } from './onDieParameters';
import { Quantity } from './quantity';
import { Coordinates } from './coordinates';
import { WallParameters } from './wallsParameters';

/** Per model: a key it does not model survives, and a modelled value that is cleared stays cleared. */
describe('models keep the keys they do not model', () => {
  it('Quantity', () => {
    const quantity = new Quantity();
    quantity.loadConfiguration({ min: 3, max: 3, _editor: { board_sync: true }, a: 1 });
    expect(quantity.getSnakeParams()).toEqual({ min: 3, max: 3, _editor: { board_sync: true }, a: 1 });

    Object.assign(quantity, { value1: null, value2: null, boardSync: false });
    expect(quantity.getSnakeParams()).toEqual({ a: 1 });
  });

  it('Dimensions', () => {
    const dimensions = new Dimensions();
    dimensions.loadConfiguration({ size_x: 3, size_y: 4, a: 1 });
    expect(dimensions.getSnakeParams()).toEqual({ size_x: 3, size_y: 4, a: 1 });
  });

  it('MapRange', () => {
    const range = new MapRange();
    range.loadConfiguration({ from: 3, to: 3, a: 1 });
    expect(range.getSnakeParams()).toEqual({ from: 3, to: 3, a: 1 });

    Object.assign(range, { from: null, to: null });
    expect(range.getSnakeParams()).toEqual({ a: 1 });
  });

  it('OnDieParameters', () => {
    const onDie = new OnDieParameters();
    onDie.loadConfiguration({ reset_required_items_quantity: true, reset_item_list: true, a: 1 });

    Object.assign(onDie, { resetRequiredItemsQuantity: null, resetItemList: null });
    expect(onDie.getSnakeParams()).toEqual({ a: 1 });
  });

  it('FruitData, also in clones and cropped copies', () => {
    const fruit = new FruitData();
    fruit.loadConfiguration({ x: { from: 1, to: 8, a: 1 }, y: 2, graphic: {} });
    const saved = { x: { from: 1, to: 8, a: 1 }, y: 2, graphic: {} };

    expect(fruit.clone().getSnakeParams()).toEqual(saved);
    expect(fruit.croppedTo(5, 5)!.getSnakeParams()).toEqual({ ...saved, x: { from: 1, to: 4, a: 1 } });
  });

  it('EnemyData, also in clones', () => {
    const enemy = EnemyData.fromConfiguration({ x: 1, y: 2, direction: 'up', difficulty_use: false, a: 1 }, eEnemyType.normal)!;
    expect(enemy.clone().getSnakeParams()).toEqual({ x: 1, y: 2, direction: 'up', a: 1 });
  });

  it('EnemyDefinitions', () => {
    const definitions = new EnemyDefinitions();
    definitions.loadConfiguration({ quantities: { normal: 1, erratic: 2, b: 1 }, a: 1 });

    Object.assign(definitions, { normalEnemy: null, erraticEnemy: null, defineEnemyQuantities: false });
    expect(definitions.getSnakeParams()).toEqual({ a: 1 });
  });

  it('WallParameters: a removed snake takes its keys with it', () => {
    const walls = new WallParameters();
    walls.loadConfiguration({ walls: [[0, 0, 0, 0]], snake: { head: { x: 1, y: 0, a: 1 }, tail: [], b: 1 } });
    expect(walls.getSnakeParams().snake).toMatchObject({ head: { a: 1 }, b: 1 });

    walls.snake = [];
    expect(walls.getSnakeParams().snake).toBeNull();
    walls.snake = [new Coordinates(0, 1)];
    expect(walls.getSnakeParams().snake).not.toHaveProperty('b');
  });

  it('MapParameters: clearing every modelled value leaves only the unknown keys', () => {
    const map = new MapParameters();
    map.loadConfiguration({
      game_speed: 1, simultaneous_fruits: 1, fruit_required: 1, on_die: { reset_item_list: true },
      walls: [[0]], snake: { head: { x: 0, y: 0 } }, fruit_list: [{ x: 0, y: 0 }], dimensions: { size_x: 1, size_y: 1 },
      enemy_details: { quantities: { normal: 1 } }, a: 1
    });

    Object.assign(map, {
      gameSpeed: null, simultaneousFruit: null, fruitRequired: null, onDieParameters: null, walls: null,
      dimensions: null, enemyDefinitions: null
    });
    expect(map.getSnakeParams()).toEqual({ a: 1 });
  });

  it('AdventureGlobalParameters: clearing every modelled value leaves only the unknown keys', () => {
    const parameters = new AdventureGlobalParameters();
    parameters.loadConfiguration({
      finish_game_when: { quantity_maps: 1, b: 1 }, game_speed: 1, difficulty: 1, dimensions: { size_x: 1 }, a: 1
    });

    Object.assign(parameters, { winAt: null, gameSpeed: null, difficulty: null, dimensions: null });
    expect(parameters.getSnakeParams()).toEqual({ finish_game_when: { b: 1 }, a: 1 });
  });
});
