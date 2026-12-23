import { FormGroup } from '@angular/forms';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { EnemyDefinitions } from '../../models/enemyDefinitions';
import { EnemyCandidates } from '../../models/EnemyCandidates';
import { EnemyData } from '../../models/EnemyData';
import { FruitData } from '../../models/FruitData';
import { Coordinates } from '../../models/coordinates';
import { Dimensions } from '../../models/dimensions';
import { WallParameters } from '../../models/wallsParameters';
import { eDirection } from '../../enums/eDirection';
import { eEnemyType } from '../../enums/eEnemyType';
import { eEmitEvent } from '../../enums/eEmitEvent';
import { eSelectButton } from '../../enums/eSelectButton';
import { EventBusService } from '../../services/event-bus.service';
import { DropDownButtonComponent } from '../drop-down-button/drop-down-button.component';
import { FruitListComponent } from '../fruit-list/fruit-list.component';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';

import { WallsComponent } from './walls.component';

/**
 * Behavior specs for the board editor. They drive it the way a user does, through the rendered cells, the
 * buttons, the dropdowns and the save/resize events, and they check the rendered board and the saved model.
 * They rely on no internal field, so they must keep passing, unchanged, through any refactor of the component.
 */
describe('WallsComponent behavior', () => {
  let fixture: ComponentFixture<WallsComponent>;
  let walls: WallParameters;
  let enemyDefinitions: EnemyDefinitions;
  let inputGroup: FormGroup;
  let save$: Subject<boolean>;
  let resize$: Subject<Dimensions>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WallsComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    }).compileComponents();
  });

  function emptyGrid(size = 10): number[][] {
    return Array.from({ length: size }, () => new Array(size).fill(0));
  }

  function create(options: { grid?: number[][]; snake?: Coordinates[]; fruits?: FruitData[]; enemies?: EnemyData[]; newMap?: boolean } = {}) {
    const grid = options.grid ?? emptyGrid();
    walls = new WallParameters();
    if (!options.newMap) {
      walls.walls = grid;
    }
    if (options.snake) {
      walls.snake = options.snake;
    }
    if (options.fruits) {
      walls.fruitList = options.fruits;
    }
    enemyDefinitions = new EnemyDefinitions();
    if (options.enemies) {
      enemyDefinitions.normalEnemyList = new EnemyCandidates(eEnemyType.normal);
      enemyDefinitions.normalEnemyList.enemyList = options.enemies.filter(e => e.enemyType === eEnemyType.normal);
      enemyDefinitions.erraticEnemyList = new EnemyCandidates(eEnemyType.erratic);
      enemyDefinitions.erraticEnemyList.enemyList = options.enemies.filter(e => e.enemyType === eEnemyType.erratic);
    }
    inputGroup = new FormGroup({});
    save$ = new Subject<boolean>();
    resize$ = new Subject<Dimensions>();

    fixture = TestBed.createComponent(WallsComponent);
    fixture.componentRef.setInput('key', 'test');
    fixture.componentRef.setInput('inputGroup', inputGroup);
    fixture.componentRef.setInput('eventSave', save$);
    fixture.componentRef.setInput('eventResize', resize$);
    fixture.componentRef.setInput('dimensions', { dimensionX: grid[0].length, dimensionY: grid.length });
    fixture.componentRef.setInput('enemyDefinitionsParameters', enemyDefinitions);
    fixture.componentRef.setInput('wallsParameters', walls);
    fixture.detectChanges();
    pointer = null;
  }

  // ---------- driving the UI ----------

  function cell(i: number, j: number): HTMLElement {
    const row = fixture.nativeElement.querySelectorAll('tbody tr')[i] as HTMLElement;
    return row.querySelectorAll('td')[j] as HTMLElement;
  }

  function fire(target: HTMLElement, type: string) {
    target.dispatchEvent(new MouseEvent(type));
    fixture.detectChanges();
  }

  // A pointer that moves like a real one: leaving a cell before entering the next, and entering before clicking.
  let pointer: [number, number] | null = null;

  function hover(i: number, j: number) {
    if (pointer && pointer[0] === i && pointer[1] === j) {
      return;
    }
    if (pointer) {
      fire(cell(...pointer), 'mouseleave');
    }
    pointer = [i, j];
    fire(cell(i, j), 'mouseenter');
  }

  function click(i: number, j: number) {
    hover(i, j);
    fire(cell(i, j), 'click');
  }

  function leaveBoard() {
    if (pointer) {
      fire(cell(...pointer), 'mouseleave');
      pointer = null;
    }
    fire(fixture.nativeElement.querySelector('table'), 'mouseleave');
  }

  /** Click the toolbar button whose text is `text`. */
  function pressButton(text: string) {
    const buttons = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLElement[];
    const button = buttons.find(b => b.textContent?.trim() === text);
    if (!button) {
      throw new Error(`button "${text}" not found`);
    }
    fire(button, 'click');
  }

  function pressTrash() {
    const button = (fixture.nativeElement as HTMLElement).querySelector('button .fa-trash')?.closest('button');
    if (!button) {
      throw new Error('trash button not found');
    }
    fire(button, 'click');
  }

  /** Pick an option in one of the toolbar dropdowns, identified by the end of its key. */
  function pickInDropdown(keySuffix: string, option: eSelectButton) {
    const dropdown = fixture.debugElement
      .queryAll(By.directive(DropDownButtonComponent))
      .map(d => d.componentInstance as DropDownButtonComponent)
      .find(d => d.key() === 'test' + keySuffix);
    if (!dropdown) {
      throw new Error(`dropdown ${keySuffix} not found`);
    }
    dropdown.eventSelectButton.emit(option);
    fixture.detectChanges();
  }

  const selectTool = (tool: eSelectButton) => pickInDropdown('_element', tool);

  function save() {
    save$.next(true);
    fixture.detectChanges();
  }

  function cancel() {
    save$.next(false);
    fixture.detectChanges();
  }

  function resize(x: number, y: number) {
    resize$.next(new Dimensions(x, y));
    fixture.detectChanges();
  }

  // ---------- reading the UI ----------

  const has = (i: number, j: number, cssClass: string) => cell(i, j).classList.contains(cssClass);

  /** The board as text: # wall, H snake head, b snake body, N normal enemy, E erratic enemy, . free. */
  function board(): string[] {
    const rows = Array.from(fixture.nativeElement.querySelectorAll('tbody tr')) as HTMLElement[];
    return rows.map(row => (Array.from(row.querySelectorAll('td')) as HTMLElement[]).map(td => {
      const c = td.classList;
      if (c.contains('wall-cell')) { return '#'; }
      if (c.contains('snake-head')) { return 'H'; }
      if (c.contains('snake-body')) { return 'b'; }
      if (c.contains('enemy-normal')) { return 'N'; }
      if (c.contains('enemy-erratic')) { return 'E'; }
      return c.contains('empty-cell') ? '.' : '?';
    }).join(''));
  }

  /** Cells (as "i,j") that carry `cssClass`. */
  function cellsWith(cssClass: string): string[] {
    const found: string[] = [];
    const rows = Array.from(fixture.nativeElement.querySelectorAll('tbody tr')) as HTMLElement[];
    rows.forEach((row, i) => (Array.from(row.querySelectorAll('td')) as HTMLElement[]).forEach((td, j) => {
      if (td.classList.contains(cssClass)) {
        found.push(`${i},${j}`);
      }
    }));
    return found;
  }

  const savedSnake = () => walls.snake.map(c => [c.i, c.j]);
  const savedEnemies = () => [
    ...(enemyDefinitions.normalEnemyList?.enemyList ?? []),
    ...(enemyDefinitions.erraticEnemyList?.enemyList ?? [])
  ].map(e => [e.coordinates.i, e.coordinates.j, e.direction, e.enemyType]);

  // ---------- keys the editor does not model ----------

  it('keeps the unknown keys of fruits and enemies when another fruit is moved and the map is saved', () => {
    const fruit = (x: number, extra: object) => {
      const data = new FruitData();
      data.loadConfiguration({ x, y: 1, ...extra });
      return data;
    };
    const enemy = EnemyData.fromConfiguration({ x: 3, y: 3, direction: 'up', speed: 3 }, eEnemyType.normal)!;
    create({ fruits: [fruit(1, { color: 'red' }), fruit(2, {})], enemies: [enemy] });
    selectTool(eSelectButton.Fruits);
    const list = fixture.debugElement.query(By.directive(FruitListComponent)).componentInstance as FruitListComponent;
    const [first, second] = list.fruitList();

    list.changeFruitOrder(second.id, first.id);
    fixture.detectChanges();
    save();

    expect(walls.fruitList.map(f => f.getSnakeParams())).toEqual([{ x: 2, y: 1 }, { x: 1, y: 1, color: 'red' }]);
    expect(enemyDefinitions.normalEnemyList!.getSnakeParams()).toEqual(
      [{ x: 3, y: 3, direction: 'up', difficulty_use: true, speed: 3 }]);
  });

  // ---------- walls ----------

  describe('walls', () => {
    beforeEach(() => create());

    it('toggles a single cell and saves it', () => {
      click(1, 1);
      expect(board()[1]).toBe('.#........');
      expect(inputGroup.touched).toBe(true);

      click(1, 2);
      click(1, 2);
      save();

      expect(walls.walls[1]).toEqual([0, 1, 0, 0, 0, 0, 0, 0, 0, 0]);
    });

    it('previews a single-cell change on hover', () => {
      hover(1, 1);
      expect(has(1, 1, 'range-selected-add')).toBe(true);

      hover(1, 2);
      expect(has(1, 1, 'range-selected-add')).toBe(false);
      expect(has(1, 2, 'range-selected-add')).toBe(true);
    });

    it('adds a wall range, previewing it while choosing the second corner', () => {
      pressButton('Wall Range');
      click(2, 3);
      expect(has(2, 3, 'selected-cell')).toBe(true);

      hover(1, 1);
      expect(cellsWith('range-selected-add')).toEqual(['1,1', '1,2', '1,3', '2,1', '2,2', '2,3']);

      click(1, 1);
      expect(board().slice(0, 4)).toEqual(['..........', '.###......', '.###......', '..........']);
      expect(cellsWith('range-selected-add')).toEqual([]);
      expect(cellsWith('selected-cell')).toEqual([]);
    });

    it('clears and inverts ranges', () => {
      pressButton('Wall Range');
      click(0, 0);
      click(1, 3);
      pressButton('Clear Range');
      click(0, 1);
      click(1, 2);
      expect(board().slice(0, 2)).toEqual(['#..#......', '#..#......']);

      pressButton('Invert Range');
      click(0, 2);
      click(0, 4);
      expect(board()[0]).toBe('#.#.#.....');
    });

    it('starts a new map (no walls yet) with an empty board', () => {
      create({ newMap: true });

      expect(board()).toEqual(emptyGrid().map(row => row.map(() => '.').join('')));
    });

    it('reverts unsaved edits on Cancel on a new map', () => {
      create({ newMap: true });

      click(1, 1);
      cancel();

      expect(board()[1]).toBe('..........');
    });

    it('reverts unsaved edits on Cancel', () => {
      const grid = emptyGrid();
      grid[0][0] = 1;
      create({ grid });

      click(5, 5);
      click(0, 0);
      cancel();

      expect(board()[0]).toBe('#.........');
      expect(board()[5]).toBe('..........');
    });
  });

  // ---------- snake ----------

  describe('snake', () => {
    beforeEach(() => {
      create();
      selectTool(eSelectButton.Snake);
    });

    it('places a head, offers the free cells in line, previews and places a body segment', () => {
      click(2, 2);
      expect(board()[2]).toBe('..H.......');
      // every free cell in the head's row and column is offered (the board wraps around)
      expect(cellsWith('add-snake').length).toBe(18);

      hover(2, 5);
      expect(cellsWith('preview-snake')).toEqual(['2,3', '2,4', '2,5']);

      click(2, 5);
      expect(board()[2]).toBe('..Hbbb....');

      click(4, 5);
      expect(board().slice(2, 5)).toEqual(['..Hbbb....', '.....b....', '.....b....']);

      save();
      expect(savedSnake()).toEqual([[2, 2], [2, 3], [2, 4], [2, 5], [3, 5], [4, 5]]);
    });

    it('goes around the edge when that is the shorter way', () => {
      click(0, 0);
      click(0, 8);
      save();

      expect(savedSnake()).toEqual([[0, 0], [0, 9], [0, 8]]);
    });

    it('does not offer cells behind a wall', () => {
      selectTool(eSelectButton.Walls);
      click(2, 4);
      selectTool(eSelectButton.Snake);

      click(2, 2);

      expect(has(2, 3, 'add-snake')).toBe(true);
      expect(has(2, 4, 'add-snake')).toBe(false);
      // the leftward walk wraps round the edge, up to the far side of the wall
      expect(has(2, 9, 'add-snake')).toBe(true);
      expect(has(2, 5, 'add-snake')).toBe(true);
    });

    it('drops a half-placed snake (head only) when switching tools', () => {
      click(2, 2);
      selectTool(eSelectButton.Walls);

      expect(board()[2]).toBe('..........');
    });

    it('keeps a finished snake when switching tools, and offers its tail again on return', () => {
      click(2, 2);
      click(2, 4);
      selectTool(eSelectButton.Walls);
      expect(board()[2]).toBe('..Hbb.....');
      expect(cellsWith('add-snake')).toEqual([]);

      selectTool(eSelectButton.Snake);
      expect(has(2, 5, 'add-snake')).toBe(true);
    });

    it('removes the snake with the trash button', () => {
      click(2, 2);
      click(2, 4);
      pressTrash();

      expect(board()[2]).toBe('..........');
      save();
      expect(savedSnake()).toEqual([]);
    });

    it('counts removing a loaded snake as an edit, so it can be saved and a resize does not bring it back', () => {
      create({ snake: [new Coordinates(2, 2), new Coordinates(2, 3)] });
      selectTool(eSelectButton.Snake);

      pressTrash();
      expect(inputGroup.touched).toBe(true);

      resize(8, 8);
      expect(board()[2]).toBe('........');
    });

    it('clears the segment preview, but not the offered cells, when the pointer leaves the board', () => {
      click(2, 2);
      hover(2, 5);
      leaveBoard();

      expect(cellsWith('preview-snake')).toEqual([]);
      expect(has(2, 5, 'add-snake')).toBe(true);
    });
  });

  // ---------- enemies ----------

  describe('enemies', () => {
    it('places a normal enemy and picks its direction on the board', () => {
      create();
      const emit = vi.spyOn(TestBed.inject(EventBusService), 'emit');
      selectTool(eSelectButton.Enemies);

      hover(3, 3);
      expect(has(3, 3, 'enemy-preview')).toBe(true);
      click(3, 3);
      expect(cellsWith('available-enemy-direction')).toEqual(['2,3', '3,2', '3,4', '4,3']);

      hover(4, 3);
      expect(has(4, 3, 'preview-direction')).toBe(true);
      click(4, 3);
      expect(board()[3]).toBe('...N......');
      expect(has(4, 3, 'selected-enemy-direction')).toBe(true);

      pressButton('Done');
      expect(cellsWith('enemy-current-direction')).toEqual(['4,3']);
      expect(emit).toHaveBeenCalledWith(expect.objectContaining({ name: eEmitEvent.changeBoardDefinedNormalEnemies, value: 1 }));

      save();
      expect(savedEnemies()).toEqual([[3, 3, eDirection.down, eEnemyType.normal]]);
    });

    it('places an erratic enemy with the type and direction dropdowns', () => {
      create();
      selectTool(eSelectButton.Enemies);

      click(3, 3);
      pickInDropdown('_enemyType', eSelectButton.EnemyTypeRandom);
      pickInDropdown('_enemyDirection', eSelectButton.Left);
      pressButton('Done');

      expect(board()[3]).toBe('...E......');
      expect(cellsWith('enemy-current-direction')).toEqual(['3,2']);
      save();
      expect(savedEnemies()).toEqual([[3, 3, eDirection.left, eEnemyType.erratic]]);
    });

    it('wraps the direction cells around the edge', () => {
      create();
      selectTool(eSelectButton.Enemies);

      click(0, 0);

      expect(cellsWith('available-enemy-direction')).toEqual(['0,1', '0,9', '1,0', '9,0']);
    });

    it('cancels an enemy before its direction is chosen', () => {
      create();
      selectTool(eSelectButton.Enemies);

      click(3, 3);
      pressButton('Cancel');

      expect(board()[3]).toBe('..........');
      expect(cellsWith('available-enemy-direction')).toEqual([]);
      save();
      expect(savedEnemies()).toEqual([]);
    });

    it('edits the direction of an existing enemy', () => {
      create({ enemies: [new EnemyData(3, 3, eDirection.up, eEnemyType.normal)] });
      expect(cellsWith('enemy-current-direction')).toEqual(['2,3']);
      selectTool(eSelectButton.Enemies);

      click(3, 3);
      expect(has(2, 3, 'selected-enemy-direction')).toBe(true);
      click(3, 4);
      pressButton('Done');

      expect(cellsWith('enemy-current-direction')).toEqual(['3,4']);
      save();
      expect(savedEnemies()).toEqual([[3, 3, eDirection.right, eEnemyType.normal]]);
    });

    it('removes an enemy with the trash button', () => {
      create({ enemies: [new EnemyData(3, 3, eDirection.up, eEnemyType.normal)] });
      selectTool(eSelectButton.Enemies);

      click(3, 3);
      pressTrash();

      expect(board()[3]).toBe('..........');
      expect(cellsWith('enemy-current-direction')).toEqual([]);
      save();
      expect(savedEnemies()).toEqual([]);
    });

    it('keeps the direction marker of another enemy facing the same cell when one is removed', () => {
      create({ enemies: [new EnemyData(3, 3, eDirection.up, eEnemyType.normal), new EnemyData(1, 3, eDirection.down, eEnemyType.normal)] });
      const arrows = () => [...cell(2, 3).querySelectorAll('.enemy-arrow')].map(arrow => arrow.className);
      expect(arrows()).toEqual(['enemy-arrow up', 'enemy-arrow down']);
      selectTool(eSelectButton.Enemies);

      click(3, 3);
      pressTrash();

      expect(arrows()).toEqual(['enemy-arrow down']);
    });

    it('keeps the direction cells while the pointer leaves the board mid-edit', () => {
      create();
      selectTool(eSelectButton.Enemies);

      click(3, 3);
      leaveBoard();

      expect(cellsWith('available-enemy-direction')).toEqual(['2,3', '3,2', '3,4', '4,3']);
    });
  });

  // ---------- fruits ----------

  describe('fruits', () => {
    beforeEach(() => {
      const grid = emptyGrid();
      grid[0][0] = 1;
      create({ grid });
      selectTool(eSelectButton.Fruits);
    });

    it('places a fruit on a free cell, but not on a wall', () => {
      hover(5, 5);
      expect(has(5, 5, 'preview-fruit-point')).toBe(true);

      click(5, 5);
      click(0, 0);

      expect(has(5, 5, 'qp1')).toBe(true);
      save();
      expect(walls.fruitList.map(f => [f.iPoint, f.jPoint])).toEqual([[5, 5]]);
    });

    it('places a fruit range, previewing it while choosing the second corner', () => {
      pressButton('Possible fruit range');
      click(1, 1);
      hover(2, 3);
      expect(cellsWith('preview-fruit-range')).toEqual(['1,1', '1,2', '1,3', '2,1', '2,2', '2,3']);

      click(2, 3);
      expect(cellsWith('qr1')).toEqual(['1,1', '1,2', '1,3', '2,1', '2,2', '2,3']);
      expect(cellsWith('preview-fruit-range')).toEqual([]);

      save();
      expect(walls.fruitList.map(f => [f.fromI, f.toI, f.fromJ, f.toJ])).toEqual([[1, 2, 1, 3]]);
    });
  });

  // ---------- resize ----------

  describe('resize', () => {
    it('keeps what still fits and restores the rest when growing back without edits', () => {
      const grid = emptyGrid();
      grid[0][0] = 1;
      grid[8][8] = 1;
      create({
        grid,
        snake: [new Coordinates(1, 1), new Coordinates(1, 2)],
        enemies: [new EnemyData(3, 3, eDirection.up, eEnemyType.normal), new EnemyData(9, 9, eDirection.up, eEnemyType.normal)],
        fruits: [new FruitData(4, 4), new FruitData(9, 2)]
      });

      resize(6, 6);
      expect(board()).toEqual(['#.....', '.Hb...', '......', '...N..', '......', '......']);
      expect(cellsWith('qp1')).toEqual(['4,4']);

      resize(10, 10);
      expect(board()[8]).toBe('........#.');
      expect(board()[9]).toBe('.........N');
      expect(cellsWith('qp1')).toEqual(['4,4', '9,2']);
    });

    it('rebuilds from the edited board after an edit', () => {
      create();
      click(1, 1);
      resize(5, 5);
      resize(10, 10);

      expect(board()[1]).toBe('.#........');
    });
  });

  describe('items on the board', () => {
    const highlighted = () => Array.from(fixture.nativeElement.querySelectorAll('td.selected-item') as NodeListOf<HTMLElement>)
      .map(td => { const tr = td.parentElement as HTMLElement; return [Array.from(tr.parentElement!.children).indexOf(tr), Array.from(tr.children).indexOf(td)]; });
    const selectRow = (index: number) => {
      fire(fixture.nativeElement.querySelectorAll('app-fruit-list-element li')[index] as HTMLElement, 'click');
    };

    it('highlights the point or the region of the item selected in the list', () => {
      create({ fruits: [new FruitData(2, 3), new FruitData(5, 1, true, 6, 2)] });
      expect(highlighted()).toEqual([]);

      selectRow(0);
      expect(highlighted()).toEqual([[2, 3]]);
      expect(cell(2, 3).className).toMatch(/outline-top.*outline-right.*outline-bottom.*outline-left/);
      selectRow(1);
      expect(highlighted()).toEqual([[5, 1], [5, 2], [6, 1], [6, 2]]);
      // thick only on the region's outline: the top-left cell has its top and left sides, not the inner ones
      const sides = (i: number, j: number) => ['top', 'right', 'bottom', 'left'].filter(side => cell(i, j).classList.contains('outline-' + side));
      expect(sides(5, 1)).toEqual(['top', 'left']);
      expect(sides(6, 2)).toEqual(['right', 'bottom']);

      // a Cancel replaces the items: the old selection is no longer drawn
      save$.next(false);
      fixture.detectChanges();
      expect(highlighted()).toEqual([]);
    });

    it('rounds the corners of the ranges, over the ranges that go on under them', () => {
      create({ fruits: [new FruitData(1, 1, true, 4, 4), new FruitData(3, 3, true, 6, 6)] });
      const corners = (i: number, j: number) => ['tl', 'tr', 'br', 'bl'].map(corner => cell(i, j).style.getPropertyValue('--corner-' + corner));

      expect(corners(1, 1)).toEqual(['var(--range-0)', '', '', '']);
      expect(corners(3, 3)).toEqual(['var(--range-1)', '', '', '']);
      expect(corners(4, 4)).toEqual(['', '', 'var(--range-1)', '']);
      expect(corners(2, 2)).toEqual(['', '', '', '']);
      expect(cellsWith('rounded-range')).toHaveLength(8);
      // the outline of each: where the sides of the two cross, there is no corner to round
      expect(cellsWith('outline-top')).toEqual(['1,1', '1,2', '1,3', '1,4', '3,3', '3,4', '3,5', '3,6']);
      expect(cell(3, 4).className).toMatch(/outline-top.*outline-right/);
      expect(cellsWith('round-tr')).toEqual(['1,4', '3,6']);
      expect(cellsWith('selected-outline')).toEqual([]);

      // also while a range is drawn
      selectTool(eSelectButton.Fruits);
      pressButton('Possible fruit range');
      click(8, 1);
      hover(8, 3);
      expect(corners(8, 1)).toEqual(['var(--range-0)', '', '', 'var(--range-0)']);
      expect(corners(8, 3)).toEqual(['', 'var(--range-0)', 'var(--range-0)', '']);
    });

    it('selects an item as it is placed, in the list and on the board', () => {
      create({ fruits: [new FruitData(2, 3)] });
      const selectedRows = () => Array.from(fixture.nativeElement.querySelectorAll('app-fruit-list-element li') as NodeListOf<HTMLElement>)
        .flatMap((row, index) => row.classList.contains('active') ? [index] : []);
      selectRow(0);
      selectTool(eSelectButton.Fruits);

      click(5, 5);
      expect([selectedRows(), highlighted()]).toEqual([[1], [[5, 5]]]);
      pressButton('Possible fruit range');
      click(7, 1);
      hover(7, 2);
      click(7, 2);
      expect([selectedRows(), highlighted()]).toEqual([[2], [[7, 1], [7, 2]]]);

      selectRow(0);
      expect([selectedRows(), highlighted()]).toEqual([[0], [[2, 3]]]);
    });

    it('scrolls the list, not the page, to the item just placed', () => {
      create({});
      const list = fixture.nativeElement.querySelector('.fruit-container') as HTMLElement;
      vi.spyOn(list, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 100, 200, 300));
      vi.spyOn(HTMLLIElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 390, 200, 40));
      selectTool(eSelectButton.Fruits);
      click(5, 5);
      expect(list.scrollTop).toBe(30);
      vi.restoreAllMocks();
    });

    it('shows how many items share a range, on its last cell', () => {
      const range = (...[i, j, i2, j2]: number[]) => new FruitData(i, j, true, i2, j2);
      const copies = range(8, 8, 1, 1);
      copies.repeat = 3;
      create({ fruits: [range(3, 3, 5, 5), range(3, 3, 5, 5), range(4, 4, 5, 5), range(3, 3, 5, 6), copies, new FruitData(5, 5), new FruitData(5, 5)] });
      const counts = () => Array.from(fixture.nativeElement.querySelectorAll('.item-count') as NodeListOf<HTMLElement>).map(count => [count.title, count.textContent]);

      expect(counts()).toEqual([['3 items in this range', '3'], ['2 items on this cell', '2'], ['2 items in this range', '2']]);
      expect(cell(1, 1).querySelector('.range-count')).not.toBeNull();
      expect(cell(5, 5).querySelector('.range-count')).not.toBeNull();

      // as soon as another is drawn on the same cells
      selectTool(eSelectButton.Fruits);
      pressButton('Possible fruit range');
      click(4, 4);
      hover(5, 5);
      click(5, 5);
      expect(Array.from(cell(5, 5).querySelectorAll('.range-count')).map(count => count.textContent)).toEqual(['2', '2']);
    });

    it('rounds the four corners of a point, over the ranges under it', () => {
      create({ fruits: [new FruitData(1, 1), new FruitData(5, 5), new FruitData(5, 5, true, 7, 7)] });
      const corners = (i: number, j: number) => ['tl', 'tr', 'br', 'bl'].map(corner => cell(i, j).style.getPropertyValue('--corner-' + corner));
      const none = 'var(--range-0)', one = 'var(--range-1)';

      expect(corners(1, 1)).toEqual([none, none, none, none]);
      expect(corners(5, 5)).toEqual([none, one, one, one]);
      expect(cellsWith('point')).toEqual(['1,1', '5,5']);
      expect(cell(1, 1).className).toMatch(/outline-top.*outline-right.*outline-bottom.*outline-left/);

      selectTool(eSelectButton.Fruits);
      hover(3, 3);
      expect(corners(3, 3)).toEqual([none, none, none, none]);
    });

    it('gives a range that wraps around the edges one outline with four corners, open at the edges', () => {
      const rounded = () => Array.from({ length: 100 }, (_, k) => [Math.floor(k / 10), k % 10]).flatMap(([i, j]) =>
        ['tl', 'tr', 'br', 'bl'].filter(corner => cell(i, j).style.getPropertyValue('--corner-' + corner) !== '').map(corner => `${i},${j} ${corner}`));
      const sides = (i: number, j: number) => ['top', 'right', 'bottom', 'left'].filter(side => cell(i, j).classList.contains('outline-' + side));
      create({ fruits: [new FruitData(2, 8, true, 4, 1)] });
      expect(rounded()).toEqual(['2,1 tr', '2,8 tl', '4,1 br', '4,8 bl']);
      selectRow(0);
      expect([sides(2, 8), sides(2, 9), sides(2, 0), sides(2, 1)]).toEqual([['top', 'left'], ['top'], ['top'], ['top', 'right']]);

      // around both edges, while it is drawn and once placed
      create({});
      selectTool(eSelectButton.Fruits);
      pressButton('Possible fruit range');
      click(8, 8);
      hover(1, 1);
      const corners = ['1,1 br', '1,8 bl', '8,1 tr', '8,8 tl'];
      expect(rounded()).toEqual(corners);
      click(1, 1);
      expect(rounded()).toEqual(corners);
    });

    it('shows a tiny count on a cell holding more than one point item, and none for a region of its own', () => {
      const copies = new FruitData(4, 4);
      copies.repeat = 3;
      create({ fruits: [new FruitData(1, 1), new FruitData(1, 1), new FruitData(2, 2), copies, new FruitData(1, 1, true, 2, 2)] });
      const count = (i: number, j: number) => cell(i, j).querySelector('.item-count')?.textContent ?? null;

      expect(count(1, 1)).toBe('2');
      expect(count(2, 2)).toBeNull();
      expect(count(4, 4)).toBe('3');
      expect(count(1, 2)).toBeNull();
    });

    it('shows an item by its name, with its position next to it, and by its position without one', () => {
      const named = new FruitData(2, 3);
      named.name = 'Golden apple';
      create({ fruits: [named, new FruitData(4, 5)] });
      const rows = Array.from(fixture.nativeElement.querySelectorAll('app-fruit-list-element li') as NodeListOf<HTMLElement>);

      expect(rows[0].querySelector('.item-name')?.textContent?.trim()).toBe('Golden apple');
      expect(rows[0].querySelector('.item-position')?.textContent?.trim()).toBe(named.getDisplayText());
      expect(rows[1].querySelector('.item-name')?.textContent?.trim()).toBe(new FruitData(4, 5).getDisplayText());
      expect(rows[1].querySelector('.item-position')).toBeNull();
    });

    function item(configuration: unknown): FruitData {
      const fruit = new FruitData();
      fruit.loadConfiguration(configuration);
      return fruit;
    }
    const lastColumn = { add: ['{{map_x_dimension}}', -1] };
    const rows = () => Array.from(fixture.nativeElement.querySelectorAll('app-fruit-list-element li') as NodeListOf<HTMLElement>);

    it('draws a calculated position, also after the width changes (spec: Last column drawn)', () => {
      create({ fruits: [item({ x: lastColumn, y: 3 })] });
      selectRow(0);
      expect(highlighted()).toEqual([[3, 9]]);
      expect(rows()[0].querySelector('.not-drawn')).toBeNull();
      expect(rows()[0].textContent).toContain('x: Board width + -1');

      resize(12, 10);
      selectRow(0);
      expect(highlighted()).toEqual([[3, 11]]);
    });

    it('lists but does not draw a position only the game knows (spec: Value only known in the game)', () => {
      create({ fruits: [item({ x: '{{map_fruit_required}}', y: 3 })] });
      selectRow(0);

      expect(highlighted()).toEqual([]);
      expect(rows()[0].querySelector('.not-drawn')).not.toBeNull();
    });

    it('draws a position rounded down as the game does (spec: Rounded down)', () => {
      create({ fruits: [item({ x: { floor: { multiply: ['{{map_x_dimension}}', 0.5] } }, y: 3 })] });
      resize(25, 10);
      selectRow(0);

      expect(highlighted()).toEqual([[3, 12]]);
      expect(rows()[0].querySelector('.not-drawn')).toBeNull();
    });

    it('lists a position with an "If" but does not draw it (spec: Position with If)', () => {
      create({ fruits: [item({ x: { if: { when: '{{game_is_mobile}}', then: 2, else: 5 } }, y: 3 })] });
      selectRow(0);

      expect(highlighted()).toEqual([]);
      expect(rows()[0].querySelector('.not-drawn')).not.toBeNull();
    });

    it('does not draw a calculated position that falls outside the board', () => {
      create({ fruits: [item({ x: '{{map_x_dimension}}', y: 3 }), item({ x: { from: 2, to: lastColumn }, y: { multiply: [2, 2] } })] });
      selectRow(0);
      expect(highlighted()).toEqual([]);
      expect(rows()[0].querySelector('.not-drawn')).not.toBeNull();

      selectRow(1);
      expect(highlighted()).toEqual([2, 3, 4, 5, 6, 7, 8, 9].map(j => [4, j]));
    });
  });
});
