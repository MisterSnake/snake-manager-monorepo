import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { BoardState, Cell, eCell, eMark } from '../board/board-state';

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
}
