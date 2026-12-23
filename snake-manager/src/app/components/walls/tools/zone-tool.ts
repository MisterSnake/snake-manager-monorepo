import { WallZone } from '../../../models/sectionGraphics';
import { BoardState, BoardTool, Cell, eMark, rectangle } from '../board/board-state';
import { HIGHLIGHT_BOTTOM, HIGHLIGHT_IN, HIGHLIGHT_LEFT, HIGHLIGHT_RIGHT, HIGHLIGHT_TOP } from './fruit-tool';

/** The outline of the wall zones: 0 for a cell outside them, else `HIGHLIGHT_IN` plus its sides on a zone's border. */
export function zoneOutline(board: BoardState, zones: readonly WallZone[]): number[][] {
  if (zones.length === 0) {
    return [];
  }
  const outline = board.matrix(0);
  for (const zone of zones) {
    const cells = zone.cellsOn(board.dimX, board.dimY);
    if (cells === null) {
      continue;
    }
    for (let i = cells.fromI; i <= cells.toI; i++) {
      for (let j = cells.fromJ; j <= cells.toJ; j++) {
        outline[i][j] |= HIGHLIGHT_IN
          | (i === cells.fromI ? HIGHLIGHT_TOP : 0) | (j === cells.toJ ? HIGHLIGHT_RIGHT : 0)
          | (i === cells.toI ? HIGHLIGHT_BOTTOM : 0) | (j === cells.fromJ ? HIGHLIGHT_LEFT : 0);
      }
    }
  }
  return outline;
}

/**
 * Marks a wall zone: press on a corner, drag to the opposite one and release (outside the board, the last cell counts).
 * A click marks one cell. It changes nothing on the board.
 */
export class ZoneTool implements BoardTool {
  private firstCorner: Cell | null = null;
  private last: Cell | null = null;

  readonly reducedSelection = false;
  readonly onlyFreeCellSelection = false;

  constructor(private readonly board: BoardState, private readonly marked: (cells: ReturnType<typeof rectangle>) => void) {}

  press(cell: Cell): void {
    this.firstCorner = this.last = cell;
    this.preview();
  }

  hover(i: number, j: number): void {
    if (this.firstCorner !== null) {
      this.last = { i, j };
      this.preview();
    }
  }

  /** The end of a drag; on the cell where it began, it is a click, which arrives next. */
  release(): void {
    const { firstCorner, last } = this;
    this.cancel();
    if (firstCorner !== null && last !== null && (firstCorner.i !== last.i || firstCorner.j !== last.j)) {
      this.marked(rectangle(firstCorner, last));
    }
  }

  click(i: number, j: number): void {
    this.cancel();
    this.marked(rectangle({ i, j }, { i, j }));
  }

  leave(): void {
    // the rectangle stays drawn up to the last cell
  }

  cancel(): void {
    if (this.firstCorner !== null) {
      this.firstCorner = this.last = null;
      this.board.clearMarks();
    }
  }

  private preview(): void {
    if (this.firstCorner === null || this.last === null) {
      return;
    }
    const cells = rectangle(this.firstCorner, this.last);
    this.board.marks.forEach((row, i) => row.forEach((_, j) => {
      row[j] = i >= cells.fromI && i <= cells.toI && j >= cells.fromJ && j <= cells.toJ ? eMark.ZonePreview : eMark.None;
    }));
  }
}
