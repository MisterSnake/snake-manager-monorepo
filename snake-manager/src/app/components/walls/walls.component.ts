import { ChangeDetectorRef, Component, OnInit, OnDestroy, ChangeDetectionStrategy, effect, input, untracked, inject } from '@angular/core';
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
import { BoardState, BoardTool, eMark } from './board/board-state';
import { EnemyTool, eEnemyStage } from './tools/enemy-tool';
import { FruitTool, eFruitMode } from './tools/fruit-tool';
import { SnakeTool, eSnakeStage } from './tools/snake-tool';
import { WallsTool, eWallTool } from './tools/walls-tool';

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

  readonly key = input.required<string>();
  /** Updated in place by a resize. */
  readonly dimensions = input.required<{ dimensionX: number; dimensionY: number }>();
  readonly enemyDefinitionsParameters = input.required<EnemyDefinitions>();
  readonly wallsParameters = input.required<WallParameters>();
  readonly inputGroup = input.required<AbstractControl>();
  /** true: Save, false: Cancel. */
  readonly eventSave = input.required<Observable<boolean>>();
  readonly eventResize = input.required<Observable<Dimensions>>();

  protected readonly eSelectButton = eSelectButton;
  protected readonly eSize = eSize;
  protected readonly eWallTool = eWallTool;
  protected readonly eSnakeStage = eSnakeStage;
  protected readonly eEnemyStage = eEnemyStage;
  protected readonly eFruitMode = eFruitMode;

  readonly editionOptions: eSelectButton[] = [eSelectButton.Walls, eSelectButton.Snake, eSelectButton.Enemies, eSelectButton.Fruits];
  selectedEditionOption = eSelectButton.Walls;

  readonly board = new BoardState(() => this.dimensions());
  readonly walls = new WallsTool(this.board, () => this.markAsEdited());
  readonly snake = new SnakeTool(this.board, () => this.markAsEdited());
  readonly enemies = new EnemyTool(
    this.board,
    { edited: () => this.markAsEdited(), touched: () => this.inputGroup().markAsTouched() },
    inject(OptionButtonService),
    inject(EventBusService)
  );
  readonly fruits = new FruitTool(this.board, () => this.markAsEdited(), inject(ToastrService));

  /** Set by an edit: the next resize then starts from the edited board instead of the one it last rebuilt. */
  private editedSinceResize = false;

  private saveSubscription = new Subscription();
  private resizeSubscription = new Subscription();

  constructor() {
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
  }

  private get activeTool(): BoardTool {
    switch (this.selectedEditionOption) {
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
    const editingEnemies = this.selectedEditionOption === eSelectButton.Enemies;
    return [
      this.walls.usesRange && 'range-selection',
      this.activeTool.reducedSelection && 'reduced-selection',
      this.activeTool.onlyFreeCellSelection && 'only-free-cell-selection',
      editingEnemies && this.enemies.selectedType === eSelectButton.EnemyTypeNormal && 'normal-enemy-edition',
      editingEnemies && this.enemies.selectedType === eSelectButton.EnemyTypeRandom && 'erratic-enemy-edition'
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
    this.board.clearHoverMarks(this.enemies.isEditing);
  }

  changeSelectedEditionOption(option: eSelectButton): void {
    if (this.selectedEditionOption === eSelectButton.Snake) {
      this.snake.deactivate();
    }
    this.selectedEditionOption = option;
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

  /** The fruit list changed a fruit or removed one. */
  updateFromList(): void {
    this.fruits.draw();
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
    this.snake.resize(this.selectedEditionOption === eSelectButton.Snake);
    this.enemies.resize();
    this.fruits.resize();
    this.editedSinceResize = false;
  }

  private markAsEdited(): void {
    this.editedSinceResize = true;
    this.inputGroup().markAsTouched();
  }

  /** Load the map into the board and the tools. Also how Cancel discards unsaved edits. */
  private load(): void {
    const params = this.wallsParameters();
    // without this, a Cancel would rebuild a new map from the edits it is meant to discard
    this.editedSinceResize = false;
    this.snake.remove();
    if (params.hasWallsDefined) {
      this.selectedEditionOption = eSelectButton.Walls;
      this.board.display = params.walls;
      this.board.marks = this.board.matrix(eMark.None);
      this.walls.load(params.walls);
      this.snake.load(params.hasSnakeDefined ? params.snake : null);
      this.enemies.load(this.enemyDefinitionsParameters());
      this.fruits.load(params.hasFruitListDefined ? params.fruitList : null);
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
