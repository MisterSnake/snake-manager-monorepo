import { UntypedFormGroup } from '@angular/forms';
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
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WallsComponent } from './walls.component';

function emptyWalls(dimensionX: number, dimensionY: number): number[][] {
  return Array.from({ length: dimensionY }, () => new Array(dimensionX).fill(0));
}

function wallsWith(dimensionX: number, dimensionY: number, snake: Coordinates[] = null): WallParameters {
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
    fixture.componentRef.setInput('inputGroup', new UntypedFormGroup({}));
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

      component.enemyList[0].direction = eDirection.left;
      expect(enemyDefinitions.normalEnemyList.enemyList[0].direction).toBe(eDirection.up);

      component.saveForm(false);
      expect(component.enemyList[0].direction).toBe(eDirection.up);
    });

    it('loads when only the normal enemy list is set', () => {
      const enemyDefinitions = new EnemyDefinitions();
      enemyDefinitions.normalEnemyList = new EnemyCandidates(eEnemyType.normal);
      enemyDefinitions.normalEnemyList.enemyList = [new EnemyData(2, 3, eDirection.up, eEnemyType.normal)];
      expect(enemyDefinitions.erraticEnemyList).toBeNull();

      create(wallsWith(10, 10), enemyDefinitions);

      expect(component.enemyList.length).toBe(1);
    });
  });

  // Review item 11
  describe('snake on resize', () => {
    it('resizes a map that has walls but no snake', () => {
      create(wallsWith(10, 10));

      expect(() => component.changeDimensions(8, 8)).not.toThrow();
      expect(component.snakeList).toEqual([]);
    });

    it('does not bring back the previous map\'s snake after switching maps', () => {
      create(wallsWith(10, 10, [new Coordinates(1, 1), new Coordinates(1, 2)]));
      fixture.componentRef.setInput('wallsParameters', wallsWith(10, 10));
      fixture.detectChanges();

      component.changeDimensions(8, 8);

      expect(component.snakeList).toEqual([]);
    });

    it('does not bring back a removed snake on resize', () => {
      create(wallsWith(10, 10, [new Coordinates(1, 1), new Coordinates(1, 2)]));

      component.clickButtonRemoveSnake();
      component.changeDimensions(8, 8);

      expect(component.snakeList).toEqual([]);
      expect(component.displayArray.flat()).not.toContain(component.displayMatrixValues.snakeHead);
    });

    it('keeps a snake that still fits after a resize', () => {
      create(wallsWith(10, 10, [new Coordinates(1, 1), new Coordinates(1, 2)]));

      component.changeDimensions(8, 8);

      expect(component.snakeList.map(c => [c.i, c.j])).toEqual([[1, 1], [1, 2]]);
    });
  });

  // Review item 9
  describe('fruits on resize', () => {
    // A wrapped range whose end is outside the grid makes the marking loop endless; turn that into a failure.
    function failOnEndlessLoop() {
      let calls = 0;
      const addJ = component.addJ.bind(component);
      vi.spyOn(component, 'addJ').mockImplementation((currentJ, plusJ) => {
        if (++calls > 10_000) {
          throw new Error('endless loop in the fruit range marking');
        }
        return addJ(currentJ, plusJ);
      });
    }

    function resizeWith(fruits: FruitData[], dimensionX: number, dimensionY: number) {
      component.tempFruitList = fruits;
      failOnEndlessLoop();
      component.changeDimensions(dimensionX, dimensionY);
    }

    beforeEach(() => create(wallsWith(10, 10)));

    it('drops a point fruit that lands exactly on the new edge', () => {
      expect(() => resizeWith([new FruitData(5, 2)], 10, 5)).not.toThrow();
      expect(component.fruitList).toEqual([]);
    });

    it('keeps a point fruit that still fits', () => {
      resizeWith([new FruitData(4, 2)], 10, 5);
      expect(component.fruitList.map(f => [f.iPoint, f.jPoint])).toEqual([[4, 2]]);
      expect(component.permanentFruitPointsMatrix[4][2]).toBe(1);
    });

    it('keeps a fruit with a point on I and a range on J, cropping the range', () => {
      const fruit = new FruitData(2, 1, true, 2, 8);
      expect(fruit.iPoint).toBe(2);
      expect(fruit.jRange).not.toBeNull();

      resizeWith([fruit], 5, 10);

      expect(component.fruitList.length).toBe(1);
      const cropped = component.fruitList[0];
      expect(cropped.iPoint).toBe(2);
      expect([cropped.jRange.from, cropped.jRange.to]).toEqual([1, 4]);
    });

    it('crops a fruit that is free on I and has a J range past the new width', () => {
      const fruit = new FruitData(null, 2, true, null, 8);
      expect(fruit.entireIRange).toBe(true);

      resizeWith([fruit], 5, 10);

      expect(component.fruitList.length).toBe(1);
      expect([component.fruitList[0].jRange.from, component.fruitList[0].jRange.to]).toEqual([2, 4]);
      expect(component.permanentFruitRangeMatrix[0].slice(2, 5)).toEqual([1, 1, 1]);
    });

    it('drops a range fruit that starts outside the new size', () => {
      resizeWith([new FruitData(1, 6, true, 3, 8)], 5, 10);
      expect(component.fruitList).toEqual([]);
    });

    it('keeps a range fruit that ends on the new edge as a point', () => {
      resizeWith([new FruitData(1, 4, true, 3, 8)], 5, 10);
      expect(component.fruitList.length).toBe(1);
      const cropped = component.fruitList[0];
      expect([cropped.iRange.from, cropped.iRange.to]).toEqual([1, 3]);
      expect(cropped.jRange).toBeNull();
      expect(cropped.jPoint).toBe(4);
    });

    it('keeps a free fruit', () => {
      resizeWith([new FruitData()], 5, 5);
      expect(component.fruitList.length).toBe(1);
      expect(component.fruitList[0].freeRange).toBe(true);
    });

    it('restores the original fruits when growing back without edits', () => {
      const fruit = new FruitData(null, 2, true, null, 8);
      resizeWith([fruit], 5, 10);
      component.changeDimensions(10, 10);
      expect([component.fruitList[0].jRange.from, component.fruitList[0].jRange.to]).toEqual([2, 8]);
    });
  });
});
