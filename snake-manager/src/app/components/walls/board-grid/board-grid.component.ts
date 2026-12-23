import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { BoardState, Cell, eCell, eMark } from '../board/board-state';
import { DIRECTION_FLAGS } from '../tools/enemy-tool';
import { CORNERS, HIGHLIGHT_BOTTOM, HIGHLIGHT_IN, HIGHLIGHT_LEFT, HIGHLIGHT_RIGHT, HIGHLIGHT_TOP, ROUNDED, Region, outlineSides } from '../tools/fruit-tool';

const SIDES = HIGHLIGHT_TOP | HIGHLIGHT_RIGHT | HIGHLIGHT_BOTTOM | HIGHLIGHT_LEFT;
/** The outline of a single cell. */
const POINT = outlineSides({ fromI: 0, toI: 0, fromJ: 0, toJ: 0 }, 0, 0);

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
  /** The directions of the enemies that face each cell (see EnemyTool.facing): an arrow for each. */
  readonly enemyDirections = input.required<number[][]>();
  /** How many point fruits are on each cell. */
  readonly fruitPoints = input.required<number[][]>();
  /** How many fruit ranges cover each cell. */
  readonly fruitRanges = input.required<number[][]>();
  /** How many fruit ranges have a corner at each corner of a cell (see FruitTool.rangeCorners). */
  readonly fruitRangeCorners = input<(number[] | null)[][]>([]);
  /** The sides and corners of the ranges on each cell (see FruitTool.rangeOutline). */
  readonly fruitRangeOutline = input<number[][]>([]);
  /** How many items share each range that ends on a cell, when more than one (see FruitTool.sharedRanges). */
  readonly sharedRanges = input<(number[] | null)[][]>([]);
  /** The range being drawn (see FruitTool.preview). */
  readonly fruitPreview = input<Region | null>(null);
  /** The cells of the item selected in the fruit list, with the sides on its outline (see FruitTool.highlight). */
  readonly fruitHighlight = input<number[][]>([]);
  /** The cells of the wall zones, with the sides on an outline, in the same flags. */
  readonly zoneOutline = input<number[][]>([]);
  /** CSS variables with the pictures of what is on the board, and the one of each cell (null: none, it keeps its colour). */
  readonly pictureStyles = input<Record<string, string>>({});
  readonly pictures = input<(string | null)[][]>([]);
  /** The first corner of a wall range being drawn. */
  readonly selectedCell = input<Cell | null>(null);
  /** Space-separated classes for the table, which set the cursor and the preview colors. */
  readonly tableClasses = input<string>('');

  readonly cellClick = output<Cell>();
  readonly cellDown = output<{ cell: Cell; event: MouseEvent }>();
  readonly cellEnter = output<Cell>();
  readonly cellLeave = output<Cell>();
  readonly boardLeave = output<void>();

  protected readonly eCell = eCell;
  protected readonly eMark = eMark;
  protected readonly DIRECTIONS = Object.entries(DIRECTION_FLAGS).map(([name, flag]) => ({ name, flag }));
  protected readonly HIGHLIGHT_IN = HIGHLIGHT_IN;
  protected readonly HIGHLIGHT_TOP = HIGHLIGHT_TOP;
  protected readonly HIGHLIGHT_RIGHT = HIGHLIGHT_RIGHT;
  protected readonly HIGHLIGHT_BOTTOM = HIGHLIGHT_BOTTOM;
  protected readonly HIGHLIGHT_LEFT = HIGHLIGHT_LEFT;
  protected readonly ROUNDED = ROUNDED;
  protected readonly SIDES = SIDES;

  /** True when the flags of a cell include `flag`. */
  protected has(flags: number, flag: number): boolean {
    return (flags & flag) !== 0;
  }

  /** The outline drawn on a cell: that of the range being drawn, else that of the selected item, else that of a point, else those of the ranges. */
  protected outline(i: number, j: number): number {
    const preview = this.fruitPreview();
    if (preview !== null && this.board().marks[i][j] === eMark.FruitRangePreview) {
      return outlineSides(preview, i, j);
    }
    const selected = this.fruitHighlight()[i]?.[j] ?? 0;
    if ((selected & SIDES) !== 0) {
      return selected;
    }
    return this.showsPoint(i, j) ? POINT : this.fruitRangeOutline()[i]?.[j] ?? 0;
  }

  /**
   * What shows behind each rounded corner of a cell (as in `CORNERS`; null: that corner is not rounded): the tint of the
   * ranges that go on under it. Null for a cell with no rounded corner, or that holds something else.
   */
  protected corners(i: number, j: number, outline: number): (string | null)[] | null {
    const mark = this.board().marks[i][j];
    if (this.board().display[i][j] !== eCell.Available) {
      return null;
    }
    const ranges = this.fruitRanges()[i][j];
    const tint = (count: number) => `var(--range-${Math.min(count, 5)})`;
    if (mark === eMark.FruitRangePreview) {
      return CORNERS.map(corner => (outline & corner) === corner ? tint(ranges) : null);
    }
    const counts = this.fruitRangeCorners()[i]?.[j] ?? null;
    if (this.showsPoint(i, j)) {
      return CORNERS.map((_, k) => tint(ranges - (counts?.[k] ?? 0)));
    }
    return mark === eMark.None ? counts?.map(count => count > 0 ? tint(ranges - count) : null) ?? null : null;
  }

  /** A point item on the cell, or the one a click would place. */
  protected showsPoint(i: number, j: number): boolean {
    const mark = this.board().marks[i][j];
    return mark === eMark.FruitPointPreview || (mark === eMark.None && this.fruitPoints()[i][j] > 0);
  }
}
