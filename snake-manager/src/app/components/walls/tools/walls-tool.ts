import { BoardState, BoardTool, Cell, eCell, eMark, rectangle } from '../board/board-state';

export enum eWallTool {
  ChangeOne = 1,
  AddRange = 2,
  ClearRange = 3,
  InvertRange = 4
}

const toggle = (cell: number) => cell === eCell.Wall ? eCell.Available : cell === eCell.Available ? eCell.Wall : cell;

/** What each range tool does to a cell. Snake and enemy cells are never changed. */
const rangeChange: Record<eWallTool, (cell: number) => number> = {
  [eWallTool.ChangeOne]: toggle,
  [eWallTool.AddRange]: cell => cell === eCell.Available ? eCell.Wall : cell,
  [eWallTool.ClearRange]: cell => cell === eCell.Wall ? eCell.Available : cell,
  [eWallTool.InvertRange]: toggle
};

/** Draws walls, one cell at a time or by rectangle (first corner, then second corner). */
export class WallsTool implements BoardTool {
  mode = eWallTool.ChangeOne;
  /** The first corner of a range being drawn. */
  firstCorner: Cell | null = null;
  /** The board a resize rebuilds from. */
  snapshot: number[][] = [];

  readonly reducedSelection = false;
  readonly onlyFreeCellSelection = false;

  constructor(private readonly board: BoardState, private readonly edited: () => void) {}

  get usesRange(): boolean {
    return this.mode !== eWallTool.ChangeOne;
  }

  setMode(mode: eWallTool): void {
    this.mode = mode;
    this.firstCorner = null;
    this.board.clearMarks();
  }

  click(i: number, j: number): void {
    const { display, marks } = this.board;
    if (!this.usesRange) {
      display[i][j] = toggle(display[i][j]);
      marks[i][j] = eMark.None;
    } else if (this.firstCorner === null) {
      this.firstCorner = { i, j };
      return;
    } else {
      const change = rangeChange[this.mode];
      const range = rectangle(this.firstCorner, { i, j });
      for (let ri = range.fromI; ri <= range.toI; ri++) {
        for (let rj = range.fromJ; rj <= range.toJ; rj++) {
          display[ri][rj] = change(display[ri][rj]);
        }
      }
      this.firstCorner = null;
      this.board.clearMarks();
    }
    this.edited();
  }

  hover(i: number, j: number): void {
    const { display, marks } = this.board;
    if (this.firstCorner === null) {
      switch (this.mode) {
        case eWallTool.AddRange:
          marks[i][j] = eMark.ToWall;
          break;
        case eWallTool.ClearRange:
          marks[i][j] = eMark.ToFree;
          break;
        default:
          marks[i][j] = display[i][j] === eCell.Available ? eMark.ToWall : eMark.ToFree;
      }
      return;
    }
    // preview the whole range: each mark is the value the cell will get
    const change = rangeChange[this.mode];
    const range = rectangle(this.firstCorner, { i, j });
    for (let ri = 0; ri < marks.length; ri++) {
      for (let rj = 0; rj < marks[ri].length; rj++) {
        const inside = ri >= range.fromI && ri <= range.toI && rj >= range.fromJ && rj <= range.toJ;
        marks[ri][rj] = inside ? change(display[ri][rj]) : eMark.None;
      }
    }
  }

  leave(i: number, j: number): void {
    if (this.firstCorner === null) {
      this.board.marks[i][j] = eMark.None;
    }
  }

  /** `snapshot` must be a copy of the grid now on the board. */
  load(snapshot: number[][]): void {
    this.snapshot = snapshot;
    this.firstCorner = null;
  }

  takeSnapshot(): void {
    this.snapshot = this.board.display;
  }

  /** Rebuild the board at the new size from the snapshot; new cells are free. */
  resize(): void {
    this.firstCorner = null;
    this.board.display = Array.from({ length: this.board.dimY }, (_, i) =>
      Array.from({ length: this.board.dimX }, (_, j) => this.snapshot[i]?.[j] ?? eCell.Available));
    this.board.marks = this.board.matrix(eMark.None);
  }
}
