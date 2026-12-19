import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { BoardState, Cell, eCell, eMark } from '../board/board-state';
import { HIGHLIGHT_BOTTOM, HIGHLIGHT_IN, HIGHLIGHT_LEFT, HIGHLIGHT_RIGHT, HIGHLIGHT_TOP } from '../tools/fruit-tool';

/** Draws the board and reports pointer events on its cells. It holds no state of its own. */
@Component({
  // Default on purpose: the board's matrices are edited in place by the editing tools, so the inputs keep the
  // same references and OnPush would not see the changes.
  // eslint-disable-next-line @angular-eslint/prefer-on-push-component-change-detection -- see the comment above
  changeDetection: ChangeDetectionStrategy.Default,
  selector: 'app-board-grid',
  templateUrl: './board-grid.component.html',
  styleUrls: ['./board-grid.component.css']
})
export class BoardGridComponent {
  readonly board = input.required<BoardState>();
  /** How many enemies face each cell. */
  readonly enemyDirections = input.required<number[][]>();
  /** How many point fruits are on each cell. */
  readonly fruitPoints = input.required<number[][]>();
  /** How many fruit ranges cover each cell. */
  readonly fruitRanges = input.required<number[][]>();
  /** The cells of the item selected in the fruit list, with the sides on its outline (see FruitTool.highlight). */
  readonly fruitHighlight = input<number[][]>([]);
  /** The first corner of a wall range being drawn. */
  readonly selectedCell = input<Cell | null>(null);
  /** Space-separated classes for the table, which set the cursor and the preview colors. */
  readonly tableClasses = input<string>('');

  readonly cellClick = output<Cell>();
  readonly cellEnter = output<Cell>();
  readonly cellLeave = output<Cell>();
  readonly boardLeave = output<void>();

  protected readonly eCell = eCell;
  protected readonly eMark = eMark;
  protected readonly HIGHLIGHT_IN = HIGHLIGHT_IN;
  protected readonly HIGHLIGHT_TOP = HIGHLIGHT_TOP;
  protected readonly HIGHLIGHT_RIGHT = HIGHLIGHT_RIGHT;
  protected readonly HIGHLIGHT_BOTTOM = HIGHLIGHT_BOTTOM;
  protected readonly HIGHLIGHT_LEFT = HIGHLIGHT_LEFT;

  /** True when the highlight flags of a cell include `flag`. */
  protected has(highlight: number, flag: number): boolean {
    return (highlight & flag) !== 0;
  }
}
