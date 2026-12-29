import { ChangeDetectorRef, Component, ElementRef, OnInit, OnDestroy, ChangeDetectionStrategy, computed, effect, input, output, untracked, inject } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { Observable, Subscription } from 'rxjs';
import { eSelectButton } from 'src/app/enums/eSelectButton';
import { eSize } from 'src/app/enums/eSize';
import { Coordinates } from 'src/app/models/coordinates';
import { Dimensions } from 'src/app/models/dimensions';
import { EnemyDefinitions } from 'src/app/models/enemyDefinitions';
import { WallParameters } from 'src/app/models/wallsParameters';
import { EventBusService } from 'src/app/services/event-bus.service';
import { OptionButtonService } from 'src/app/services/option-button.service';
import { DropDownButtonComponent } from '../drop-down-button/drop-down-button.component';
import { FruitListComponent } from '../fruit-list/fruit-list.component';
import { BoardGridComponent } from './board-grid/board-grid.component';
import { BoardState, BoardTool, Cell, eCell, eMark } from './board/board-state';
import { boardPictures, injectBoardImages } from './board/board-images';
import { EnemyTool, eEnemyStage } from './tools/enemy-tool';
import { FruitTool, eFruitMode } from './tools/fruit-tool';
import { SnakeTool, eSnakeStage } from './tools/snake-tool';
import { WallsTool, eWallTool } from './tools/walls-tool';
import { ZoneTool, zoneOutline } from './tools/zone-tool';
import { AdventureContext } from 'src/app/variables/adventure-context';
import { SectionContext } from '../section-parameters/section-context';
import { resolveAt } from 'src/app/engine/template-preview';
import { asRecord, isEditableExpression } from 'src/app/utils';
import { evaluateKnown } from 'src/app/models/evaluateKnown';

/**
 * The board editor of a map: walls, the snake, enemies and fruits. Each of these is an editing tool
 * (`tools/`) working on one shared board (`board/board-state.ts`); this component loads the map into them,
 * routes the pointer to the selected tool, and saves, cancels and resizes.
 */
@Component({
  // Default on purpose: the board and the tools' lists are edited in place (the board, the snake, the enemies and
  // the fruits are plain arrays), so OnPush would not see the changes. Its inputs are signals, and the two event
  // subscriptions below call markForCheck() because they change state outside of template events.
  // eslint-disable-next-line @angular-eslint/prefer-on-push-component-change-detection -- see the comment above
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [DropDownButtonComponent, FruitListComponent, BoardGridComponent],
  selector: 'app-walls',
  templateUrl: './walls.component.html',
  styleUrls: ['./walls.component.css']
})
export class WallsComponent implements OnInit, OnDestroy {
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly adventure = inject(AdventureContext, { optional: true });
  private readonly section = inject(SectionContext, { optional: true });
  /** The fruit list is saved as `{t_random_order: [...]}`: shuffled every time the map starts. */
  shuffle = false;

  readonly key = input.required<string>();
  /** Updated in place by a resize. */
  readonly dimensions = input.required<{ dimensionX: number; dimensionY: number }>();
  readonly enemyDefinitionsParameters = input.required<EnemyDefinitions>();
  readonly wallsParameters = input.required<WallParameters>();
  readonly inputGroup = input.required<AbstractControl>();
  /** true: Save, false: Cancel. */
  readonly eventSave = input.required<Observable<boolean>>();
  readonly eventResize = input.required<Observable<Dimensions>>();
  /** The length of the snake on the board (0 for none), sent on load and whenever it changes. */
  readonly snakeLength = output<number>();
  private sentSnakeLength: number | null = null;

  protected readonly eSelectButton = eSelectButton;
  protected readonly eSize = eSize;
  protected readonly eWallTool = eWallTool;
  protected readonly eSnakeStage = eSnakeStage;
  protected readonly eEnemyStage = eEnemyStage;
  protected readonly eFruitMode = eFruitMode;

  readonly tools = [
    { option: eSelectButton.Walls, name: 'Walls', icon: 'fa-cubes', colour: 'gray' },
    { option: eSelectButton.Snake, name: 'Snake', icon: 'fa-worm', colour: 'green' },
    { option: eSelectButton.Enemies, name: 'Enemies', icon: 'fa-ghost', colour: 'purple' },
    { option: eSelectButton.Fruits, name: 'Fruits', icon: 'fa-apple-whole', colour: 'red' }
  ];
  selectedTool = eSelectButton.Walls;

  readonly board = new BoardState(() => this.dimensions());
  readonly walls = new WallsTool(this.board, () => this.markAsEdited());
  readonly snake = new SnakeTool(this.board, () => this.markAsEdited());
  readonly enemies = new EnemyTool(
    this.board,
    { edited: () => this.markAsEdited(), dirty: () => this.inputGroup().markAsDirty() },
    inject(OptionButtonService),
    inject(EventBusService)
  );
  readonly fruits = new FruitTool(this.board, () => this.markAsEdited(), inject(ToastrService));

  /** Marks a wall zone of the section by dragging, in place of the selected tool. */
  readonly zones = new ZoneTool(this.board, cells => this.section?.zoneMarking()?.mark(cells));
  /** The outlines of the section's wall zones while their editor is open. */
  get zoneOutline(): number[][] {
    return zoneOutline(this.board, this.section?.shownZones() ?? []);
  }
  private readonly images = injectBoardImages();
  /** The pictures of what the board shows, as CSS variables the cells refer to. */
  readonly pictureStyles = computed(() => Object.fromEntries(Object.entries(this.images()).map(([name, image]) => [`--${name}`, image])));
  /** The picture of each cell; null: none, and it keeps its colour. An enemy being placed or edited has none until Done. */
  get pictures(): (string | null)[][] {
    const images = this.images();
    const enemies = this.enemies.list.filter(enemy => enemy !== this.enemies.selected);
    return boardPictures(this.board, this.wallGraphicAt(), this.snake.list, enemies)
      .map(row => row.map(name => name !== null && name in images ? `var(--${name})` : null));
  }
  private readonly wallGraphicAt = computed(() => {
    const board = this.section?.board() ?? null;
    return board === null ? () => 0 : this.section?.boardGraphics()?.walls.on(board.columns, board.rows) ?? (() => 0);
  });
  get markingZone(): boolean {
    return this.section !== null && this.section.zoneMarking() !== null;
  }

  /** Set by an edit: the next resize then starts from the edited board instead of the one it last rebuilt. */
  private editedSinceResize = false;

  private saveSubscription = new Subscription();
  private resizeSubscription = new Subscription();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** The end of a drag, wherever the button is released. */
  private readonly release = () => {
    this.zones.release();
    this.changeDetector.markForCheck();
  };

  constructor() {
    // the zones are edited below the board: it comes into view when one is going to be marked
    effect(() => {
      const marking = this.markingZone;
      untracked(() => {
        this.zones.cancel();
        if (marking) {
          this.host.nativeElement.querySelector('app-board-grid')?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
        }
        this.changeDetector.markForCheck();
      });
    });
    // Reload the board whenever different walls parameters are received (this also runs before the first render).
    effect(() => {
      this.wallsParameters();
      untracked(() => this.load());
    });
  }

  ngOnInit(): void {
    this.resizeSubscription = this.eventResize().subscribe(dimensions => {
      // the board only sends a resize when both dimensions are valid
      if (dimensions.x === null || dimensions.y === null) {
        return;
      }
      this.changeDimensions(dimensions.x, dimensions.y);
      this.changeDetector.markForCheck();
    });
    this.saveSubscription = this.eventSave().subscribe(save => {
      this.saveForm(save);
      this.changeDetector.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.saveSubscription.unsubscribe();
    this.resizeSubscription.unsubscribe();
    document.removeEventListener('mouseup', this.release);
    this.section?.board.set(null);
  }

  /** Tells the section's other editors what is drawn: the wall zones are compared with it. */
  private publishBoard(): void {
    const { display, dimX, dimY } = this.board;
    this.section?.board.set({ columns: dimX, rows: dimY, walls: display.map(row => row.map(cell => cell === eCell.Wall)) });
  }

  onCellDown(cell: Cell, event: MouseEvent): void {
    if (this.markingZone) {
      // a drag, not a text selection
      event.preventDefault();
      this.zones.press(cell);
      document.addEventListener('mouseup', this.release, { once: true });
    }
  }

  private get activeTool(): BoardTool {
    if (this.markingZone) {
      return this.zones;
    }
    switch (this.selectedTool) {
      case eSelectButton.Snake:
        return this.snake;
      case eSelectButton.Enemies:
        return this.enemies;
      case eSelectButton.Fruits:
        return this.fruits;
      default:
        return this.walls;
    }
  }

  /** The board's classes: the cursor, and the colors of the enemy being edited. */
  get boardClasses(): string {
    const editingEnemies = this.selectedTool === eSelectButton.Enemies;
    return [
      (this.walls.usesRange || this.markingZone) && 'range-selection',
      this.activeTool.reducedSelection && 'reduced-selection',
      this.activeTool.onlyFreeCellSelection && 'only-free-cell-selection',
      editingEnemies && this.enemies.selectedType === eSelectButton.EnemyTypeNormal && 'normal-enemy-editing',
      editingEnemies && this.enemies.selectedType === eSelectButton.EnemyTypeRandom && 'erratic-enemy-editing'
    ].filter(Boolean).join(' ');
  }

  clickCell(i: number, j: number): void {
    this.activeTool.click(i, j);
  }

  onMouseOver(i: number, j: number): void {
    this.activeTool.hover(i, j);
  }

  onMouseOut(i: number, j: number): void {
    this.activeTool.leave(i, j);
  }

  onBoardLeave(): void {
    if (!this.markingZone) {
      this.board.clearHoverMarks(this.enemies.isEditing);
    }
  }

  changeSelectedTool(option: eSelectButton): void {
    if (this.selectedTool === eSelectButton.Snake) {
      this.snake.deactivate();
    }
    this.selectedTool = option;
    if (option === eSelectButton.Snake) {
      this.snake.activate();
    }
  }

  /** The snake toolbar's trash button. */
  removeSnake(): void {
    this.snake.remove();
    // an edit: the form must show Save, and a resize must start from the current board, not the loaded snake
    this.markAsEdited();
  }

  /** The fruit list removed, reordered or edited an item: an edit, so a resize starts from it. */
  updateFromList(): void {
    this.markAsEdited();
    this.fruits.draw();
    void this.resolveTemplateItems();
  }

  setShuffle(shuffle: boolean): void {
    this.shuffle = shuffle;
    this.markAsEdited();
  }

  /**
   * Finds where the engine puts each template-based item (an archetype, or a position from a template), so the board
   * draws it there. Uses the templates as last saved; without engine 1.3.0 such items are listed but not drawn.
   */
  private async resolveTemplateItems(): Promise<void> {
    const items = this.fruits.list.filter(fruit => fruit.bases.length > 0 || 't_complement' in fruit.templated || 'x' in fruit.templated || 'y' in fruit.templated);
    if (items.length === 0 || this.adventure === null) {
      return;
    }
    const tools = await this.adventure.tools();
    if (tools === null) {
      return;
    }
    const place = this.section?.place() ?? { mapIndex: null, device: 'general' as const };
    const source = await this.adventure.resolvable(items.map(item => item.getSnakeParams()));
    if (source === null || !Array.isArray(source.value)) {
      return;
    }
    const values: unknown[] = source.value;
    for (const [index, item] of items.entries()) {
      try {
        const resolved = asRecord(resolveAt(source.configuration, values[index], place, tools)[0]?.value);
        item.resolvedJ = evaluateKnown(resolved['x'], this.fruits.known);
        item.resolvedI = evaluateKnown(resolved['y'], this.fruits.known);
        item.resolvedGraphic = resolved['graphic'];
        item.resolvedUnknown = (isEditableExpression(resolved['x']) && item.resolvedJ === null)
          || (isEditableExpression(resolved['y']) && item.resolvedI === null);
      } catch {
        item.resolvedI = item.resolvedJ = null;
        item.resolvedUnknown = false;
        item.resolvedGraphic = undefined;
      }
    }
    this.fruits.draw();
    this.changeDetector.markForCheck();
  }

  saveForm(save: boolean): void {
    if (!save) {
      this.load();
      return;
    }
    const params = this.wallsParameters();
    params.walls = this.board.display;
    params.snake = this.snake.list.map(c => new Coordinates(c.i, c.j));
    params.fruitList = this.fruits.list.map(f => f.clone());
    params.shuffleFruitList = this.shuffle;
    this.enemies.save(this.enemyDefinitionsParameters());
  }

  changeDimensions(dimensionX: number, dimensionY: number): void {
    const dimensions = this.dimensions();
    dimensions.dimensionX = dimensionX;
    dimensions.dimensionY = dimensionY;
    if (this.editedSinceResize) {
      this.walls.takeSnapshot();
      this.snake.takeSnapshot();
      this.enemies.takeSnapshot();
      this.fruits.takeSnapshot();
    }
    // the order matters: the board first, and each tool draws on it
    this.walls.resize();
    this.snake.resize(this.selectedTool === eSelectButton.Snake);
    this.enemies.resize();
    this.fruits.resize();
    this.editedSinceResize = false;
    // a position from a template may depend on the size
    void this.resolveTemplateItems();
    this.sendSnakeLength();
    this.publishBoard();
  }

  /** A snake that is only a head is not kept (see SnakeTool.deactivate), so it counts as none. */
  private sendSnakeLength(): void {
    const length = this.snake.stage === eSnakeStage.Segments ? this.snake.list.length : 0;
    if (length !== this.sentSnakeLength) {
      this.sentSnakeLength = length;
      this.snakeLength.emit(length);
    }
  }

  private markAsEdited(): void {
    this.editedSinceResize = true;
    this.inputGroup().markAsDirty();
    this.sendSnakeLength();
    this.publishBoard();
  }

  /** Load the map into the board and the tools. Also how Cancel discards unsaved edits. */
  private load(): void {
    const params = this.wallsParameters();
    const mapIndex = this.section?.place().mapIndex ?? null;
    this.fruits.level = mapIndex === null ? null : mapIndex + 1;
    // without this, a Cancel would rebuild a new map from the edits it is meant to discard
    this.editedSinceResize = false;
    this.snake.remove();
    if (params.hasWallsDefined) {
      this.selectedTool = eSelectButton.Walls;
      this.board.display = params.walls;
      this.board.marks = this.board.matrix(eMark.None);
      this.walls.load(params.walls);
      this.snake.load(params.hasSnakeDefined ? params.snake : null);
      this.enemies.load(this.enemyDefinitionsParameters());
      this.fruits.load(params.hasFruitListDefined ? params.fruitList : null);
      this.shuffle = params.shuffleFruitList;
      void this.resolveTemplateItems();
      this.sendSnakeLength();
      this.publishBoard();
    } else {
      // a new map: start from an empty board of the map's size
      this.walls.load([]);
      this.snake.load(null);
      this.enemies.clear();
      this.fruits.clear();
      this.board.marks = [];
      this.changeDimensions(this.board.dimX, this.board.dimY);
    }
  }
}
