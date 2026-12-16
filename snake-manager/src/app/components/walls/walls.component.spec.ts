import { FormGroup } from '@angular/forms';
import { of, NEVER } from 'rxjs';
import { vi } from 'vitest';
import { EnemyDefinitions } from '../../models/enemyDefinitions';
import { EnemyCandidates } from '../../models/EnemyCandidates';
import { EnemyData } from '../../models/EnemyData';
import { FruitData } from '../../models/FruitData';
import { Coordinates } from '../../models/coordinates';
import { WallParameters } from '../../models/wallsParameters';
import { eDirection } from '../../enums/eDirection';
import { eEnemyType } from '../../enums/eEnemyType';
import { eSelectButton } from '../../enums/eSelectButton';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WallsComponent } from './walls.component';
import { eCell } from './board/board-state';
import { eEnemyStage } from './tools/enemy-tool';

function emptyWalls(dimensionX: number, dimensionY: number): number[][] {
  return Array.from({ length: dimensionY }, () => new Array(dimensionX).fill(0));
}

function wallsWith(dimensionX: number, dimensionY: number, snake: Coordinates[] | null = null): WallParameters {
  const walls = new WallParameters();
  walls.walls = emptyWalls(dimensionX, dimensionY);
  if (snake) {
    walls.snake = snake;
  }
  return walls;
}

describe('WallsComponent', () => {
  let component: WallsComponent;
  let fixture: ComponentFixture<WallsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WallsComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  function create(wallsParameters: WallParameters, enemyDefinitions = new EnemyDefinitions(), dimensionX = 10, dimensionY = 10) {
    fixture = TestBed.createComponent(WallsComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('key', 'test');
    fixture.componentRef.setInput('inputGroup', new FormGroup({}));
    fixture.componentRef.setInput('eventSave', of(false));
    fixture.componentRef.setInput('eventResize', NEVER);
    fixture.componentRef.setInput('dimensions', { dimensionX, dimensionY });
    fixture.componentRef.setInput('enemyDefinitionsParameters', enemyDefinitions);
    fixture.componentRef.setInput('wallsParameters', wallsParameters);
    fixture.detectChanges();
  }

  it('should create', () => {
    create(new WallParameters(), new EnemyDefinitions(), 20, 20);
    expect(component).toBeTruthy();
  });

  // Review item 10: the editor must not mutate the model's enemies before Save
  describe('enemies and Cancel', () => {
    it('reverts an enemy edit on Cancel without touching the model', () => {
      const enemyDefinitions = new EnemyDefinitions();
      enemyDefinitions.normalEnemyList = new EnemyCandidates(eEnemyType.normal);
      enemyDefinitions.normalEnemyList.enemyList = [new EnemyData(2, 3, eDirection.up, eEnemyType.normal)];
      create(wallsWith(10, 10), enemyDefinitions);

      component.enemies.list[0].direction = eDirection.left;
      expect(enemyDefinitions.normalEnemyList.enemyList[0].direction).toBe(eDirection.up);

      component.saveForm(false);
      expect(component.enemies.list[0].direction).toBe(eDirection.up);
    });

    it('loads when only the normal enemy list is set', () => {
      const enemyDefinitions = new EnemyDefinitions();
      enemyDefinitions.normalEnemyList = new EnemyCandidates(eEnemyType.normal);
      enemyDefinitions.normalEnemyList.enemyList = [new EnemyData(2, 3, eDirection.up, eEnemyType.normal)];
      expect(enemyDefinitions.erraticEnemyList).toBeNull();

      create(wallsWith(10, 10), enemyDefinitions);

      expect(component.enemies.list.length).toBe(1);
    });
  });

  // Review item 11
  describe('snake on resize', () => {
    it('resizes a map that has walls but no snake', () => {
      create(wallsWith(10, 10));

      expect(() => component.changeDimensions(8, 8)).not.toThrow();
      expect(component.snake.list).toEqual([]);
    });

    it('does not bring back the previous map\'s snake after switching maps', () => {
      create(wallsWith(10, 10, [new Coordinates(1, 1), new Coordinates(1, 2)]));
      fixture.componentRef.setInput('wallsParameters', wallsWith(10, 10));
      fixture.detectChanges();

      component.changeDimensions(8, 8);

      expect(component.snake.list).toEqual([]);
    });

    it('does not bring back a removed snake on resize', () => {
      create(wallsWith(10, 10, [new Coordinates(1, 1), new Coordinates(1, 2)]));

      component.removeSnake();
      component.changeDimensions(8, 8);

      expect(component.snake.list).toEqual([]);
      expect(component.board.display.flat()).not.toContain(eCell.SnakeHead);
    });

    it('keeps a snake that still fits after a resize', () => {
      create(wallsWith(10, 10, [new Coordinates(1, 1), new Coordinates(1, 2)]));

      component.changeDimensions(8, 8);

      expect(component.snake.list.map(c => [c.i, c.j])).toEqual([[1, 1], [1, 2]]);
    });
  });

  // Review item 11 (leftover): enemies and fruits of a map without them must start empty on every load
  describe('enemies and fruits on a map without them', () => {
    // Place a normal enemy at (i, j) facing down, through the same calls the board's template makes.
    function addEnemy(i: number, j: number) {
      component.changeSelectedEditionOption(eSelectButton.Enemies);
      component.clickCell(i, j);
      component.onMouseOver(i + 1, j);
      component.clickCell(i + 1, j);
      component.enemies.finishEdition();
    }

    function addPointFruit(i: number, j: number) {
      component.changeSelectedEditionOption(eSelectButton.Fruits);
      component.clickCell(i, j);
    }

    function savedEnemies(enemyDefinitions: EnemyDefinitions): EnemyData[] {
      return [
        ...(enemyDefinitions.normalEnemyList?.enemyList ?? []),
        ...(enemyDefinitions.erraticEnemyList?.enemyList ?? [])
      ];
    }

    function savedFruits(walls: WallParameters): FruitData[] {
      return walls.hasFruitListDefined ? walls.fruitList : [];
    }

    it('adds an enemy and a fruit through the board (sanity check for the helpers)', () => {
      create(wallsWith(10, 10));

      addEnemy(2, 3);
      addPointFruit(5, 5);

      expect(component.enemies.list.map(e => [e.coordinates.i, e.coordinates.j, e.direction])).toEqual([[2, 3, eDirection.down]]);
      expect(component.fruits.list.map(f => [f.iPoint, f.jPoint])).toEqual([[5, 5]]);
    });

    it('does not save cancelled enemies and fruits', () => {
      const walls = wallsWith(10, 10);
      const enemyDefinitions = new EnemyDefinitions();
      create(walls, enemyDefinitions);

      addEnemy(2, 3);
      addPointFruit(5, 5);
      component.saveForm(false);
      component.saveForm(true);

      expect(savedEnemies(enemyDefinitions)).toEqual([]);
      expect(savedFruits(walls)).toEqual([]);
    });

    it('clears cancelled enemies and fruits from the editor', () => {
      create(wallsWith(10, 10));

      addEnemy(2, 3);
      addPointFruit(5, 5);
      component.saveForm(false);

      expect(component.enemies.list).toEqual([]);
      expect(component.fruits.list).toEqual([]);
      expect(component.enemies.stage).toBe(eEnemyStage.Placing);
    });

    it('does not bring back cancelled enemies and fruits on resize', () => {
      create(wallsWith(10, 10));

      addEnemy(2, 3);
      addPointFruit(5, 5);
      component.saveForm(false);
      component.changeDimensions(8, 8);

      expect(component.enemies.list).toEqual([]);
      expect(component.fruits.list).toEqual([]);
      expect(component.board.display.flat()).not.toContain(eCell.EnemyNormal);
    });

    it('does not keep the previous map\'s enemies and fruits after switching maps', () => {
      const enemyDefinitions = new EnemyDefinitions();
      enemyDefinitions.normalEnemyList = new EnemyCandidates(eEnemyType.normal);
      enemyDefinitions.normalEnemyList.enemyList = [new EnemyData(2, 3, eDirection.up, eEnemyType.normal)];
      const walls = wallsWith(10, 10);
      walls.fruitList = [new FruitData(5, 5)];
      create(walls, enemyDefinitions);
      expect(component.enemies.list.length).toBe(1);
      expect(component.fruits.list.length).toBe(1);

      fixture.componentRef.setInput('enemyDefinitionsParameters', new EnemyDefinitions());
      fixture.componentRef.setInput('wallsParameters', wallsWith(10, 10));
      fixture.detectChanges();

      expect(component.enemies.list).toEqual([]);
      expect(component.fruits.list).toEqual([]);

      component.changeDimensions(8, 8);

      expect(component.enemies.list).toEqual([]);
      expect(component.fruits.list).toEqual([]);
    });
  });

  // Review item 9
  describe('fruits on resize', () => {
    // A wrapped range whose end is outside the grid makes the marking loop endless; turn that into a failure.
    function failOnEndlessLoop() {
      let calls = 0;
      const addJ = component.board.addJ.bind(component.board);
      vi.spyOn(component.board, 'addJ').mockImplementation((currentJ, plusJ) => {
        if (++calls > 10_000) {
          throw new Error('endless loop in the fruit range marking');
        }
        return addJ(currentJ, plusJ);
      });
    }

    function resizeWith(fruits: FruitData[], dimensionX: number, dimensionY: number) {
      component.fruits.snapshot = fruits;
      failOnEndlessLoop();
      component.changeDimensions(dimensionX, dimensionY);
    }

    beforeEach(() => create(wallsWith(10, 10)));

    it('drops a point fruit that lands exactly on the new edge', () => {
      expect(() => resizeWith([new FruitData(5, 2)], 10, 5)).not.toThrow();
      expect(component.fruits.list).toEqual([]);
    });

    it('keeps a point fruit that still fits', () => {
      resizeWith([new FruitData(4, 2)], 10, 5);
      expect(component.fruits.list.map(f => [f.iPoint, f.jPoint])).toEqual([[4, 2]]);
      expect(component.fruits.pointCounts[4][2]).toBe(1);
    });

    it('keeps a fruit with a point on I and a range on J, cropping the range', () => {
      const fruit = new FruitData(2, 1, true, 2, 8);
      expect(fruit.iPoint).toBe(2);
      expect(fruit.jRange).not.toBeNull();

      resizeWith([fruit], 5, 10);

      expect(component.fruits.list.length).toBe(1);
      const cropped = component.fruits.list[0];
      expect(cropped.iPoint).toBe(2);
      expect([cropped.jRange?.from, cropped.jRange?.to]).toEqual([1, 4]);
    });

    it('crops a fruit that is free on I and has a J range past the new width', () => {
      const fruit = new FruitData(null, 2, true, null, 8);
      expect(fruit.entireIRange).toBe(true);

      resizeWith([fruit], 5, 10);

      expect(component.fruits.list.length).toBe(1);
      expect([component.fruits.list[0].jRange?.from, component.fruits.list[0].jRange?.to]).toEqual([2, 4]);
      expect(component.fruits.rangeCounts[0].slice(2, 5)).toEqual([1, 1, 1]);
    });

    it('drops a range fruit that starts outside the new size', () => {
      resizeWith([new FruitData(1, 6, true, 3, 8)], 5, 10);
      expect(component.fruits.list).toEqual([]);
    });

    it('keeps a range fruit that ends on the new edge as a point', () => {
      resizeWith([new FruitData(1, 4, true, 3, 8)], 5, 10);
      expect(component.fruits.list.length).toBe(1);
      const cropped = component.fruits.list[0];
      expect([cropped.iRange?.from, cropped.iRange?.to]).toEqual([1, 3]);
      expect(cropped.jRange).toBeNull();
      expect(cropped.jPoint).toBe(4);
    });

    it('keeps a free fruit', () => {
      resizeWith([new FruitData()], 5, 5);
      expect(component.fruits.list.length).toBe(1);
      expect(component.fruits.list[0].freeRange).toBe(true);
    });

    it('restores the original fruits when growing back without edits', () => {
      const fruit = new FruitData(null, 2, true, null, 8);
      resizeWith([fruit], 5, 10);
      component.changeDimensions(10, 10);
      expect([component.fruits.list[0].jRange?.from, component.fruits.list[0].jRange?.to]).toEqual([2, 8]);
    });
  });
});
