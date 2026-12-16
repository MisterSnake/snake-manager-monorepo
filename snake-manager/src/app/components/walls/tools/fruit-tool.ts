import { ToastrService } from 'ngx-toastr';
import { Coordinates } from 'src/app/models/coordinates';
import { FruitData } from 'src/app/models/FruitData';
import { BoardState, BoardTool, eCell, eMark } from '../board/board-state';

export enum eFruitMode {
  /** A fruit always appears on one cell. */
  Point = 1,
  /** A fruit appears anywhere in a rectangle (first corner, then second corner). */
  Range = 2
}

/** Places fruit positions: single cells or probable ranges. The fruit list below the board edits the same list. */
export class FruitTool implements BoardTool {
  mode = eFruitMode.Point;
  /** The first corner of a range being drawn. */
  rangeStart: Coordinates | null = null;
  /** Edited in place by the fruit list too, so the array itself must not be replaced while editing. */
  list: FruitData[] = [];
  /** The fruits a resize rebuilds from. */
  snapshot: FruitData[] = [];
  /** How many point fruits are on each cell. */
  pointCounts: number[][] = [];
  /** How many fruit ranges cover each cell. */
  rangeCounts: number[][] = [];

  readonly reducedSelection = false;

  constructor(private readonly board: BoardState, private readonly edited: () => void, private readonly toastr: ToastrService) {}

  get onlyFreeCellSelection(): boolean {
    return this.mode === eFruitMode.Point;
  }

  setMode(mode: eFruitMode): void {
    this.mode = mode;
    this.rangeStart = null;
  }

  click(i: number, j: number): void {
    if (this.mode === eFruitMode.Point) {
      if (this.board.display[i][j] !== eCell.Wall) {
        this.list.push(new FruitData(i, j));
        this.toastr.success('Fruit created at the selected point', 'Fruit Created!');
        this.edited();
        this.pointCounts[i][j] += 1;
      }
    } else if (this.rangeStart === null) {
      this.rangeStart = new Coordinates(i, j);
    } else {
      this.list.push(new FruitData(this.rangeStart.i, this.rangeStart.j, true, i, j));
      this.toastr.success('Fruit created in the selected range', 'Fruit Created!');
      this.edited();
      this.commitRangePreview();
      this.rangeStart = null;
    }
  }

  hover(i: number, j: number): void {
    if (this.mode === eFruitMode.Point) {
      if (this.board.display[i][j] === eCell.Available) {
        this.board.marks[i][j] = eMark.FruitPointPreview;
      }
    } else if (this.rangeStart === null) {
      this.board.marks[i][j] = eMark.FruitRangePreview;
    } else {
      this.previewRange(i, j);
    }
  }

  leave(i: number, j: number): void {
    const { marks } = this.board;
    if (this.mode === eFruitMode.Point) {
      if (marks[i][j] === eMark.FruitPointPreview) {
        marks[i][j] = eMark.None;
      }
    } else if (this.rangeStart === null && marks[i][j] === eMark.FruitRangePreview) {
      marks[i][j] = eMark.None;
    }
  }

  /** `fruits` is null when the map has none. */
  load(fruits: FruitData[] | null): void {
    if (fruits) {
      this.list = fruits.map(f => f.clone());
      this.snapshot = [...this.list];
      this.draw();
    } else {
      // reset, or a Save or resize would bring back cancelled fruits or the previous map's
      this.clear();
      this.clearCounts();
    }
  }

  clear(): void {
    this.list = [];
    this.snapshot = [];
  }

  takeSnapshot(): void {
    this.snapshot = [...this.list];
  }

  /** Crop the fruits to the new size (see FruitData.croppedTo); those left outside are dropped. */
  resize(): void {
    this.list = this.snapshot
      .map(fruit => fruit.croppedTo(this.board.dimX, this.board.dimY))
      .filter(fruit => fruit !== null);
    this.draw();
  }

  /** Recount every fruit, after the list changed. */
  draw(): void {
    this.clearCounts();
    for (const fruit of this.list) {
      if (fruit.iPoint !== null && fruit.jPoint !== null) {
        this.pointCounts[fruit.iPoint][fruit.jPoint] += 1;
      } else if (!fruit.freeRange) {
        this.countRange(
          fruit.fromI ?? 0,
          fruit.toI ?? this.board.dimY - 1,
          fruit.fromJ ?? 0,
          fruit.toJ ?? this.board.dimX - 1
        );
      }
    }
  }

  private clearCounts(): void {
    this.pointCounts = this.board.matrix(0);
    this.rangeCounts = this.board.matrix(0);
  }

  /** Mark the range from `rangeStart` to the cell under the pointer (wrapping around the edges). */
  private previewRange(i: number, j: number): void {
    this.board.clearMarks();
    // only called while a range is being drawn
    if (this.rangeStart === null) {
      return;
    }
    this.forEachCellInRange(this.rangeStart.i, i, this.rangeStart.j, j, (ri, rj) => {
      this.board.marks[ri][rj] = eMark.FruitRangePreview;
    });
  }

  /** Count the previewed range as a fruit range, and clear the preview. */
  private commitRangePreview(): void {
    const { marks } = this.board;
    for (let i = 0; i < this.board.dimY; i++) {
      for (let j = 0; j < this.board.dimX; j++) {
        if (marks[i][j] === eMark.FruitRangePreview) {
          this.rangeCounts[i][j] += 1;
          marks[i][j] = eMark.None;
        }
      }
    }
  }

  private countRange(fromI: number, toI: number, fromJ: number, toJ: number): void {
    this.board.clearMarks();
    this.forEachCellInRange(fromI, toI, fromJ, toJ, (i, j) => {
      this.rangeCounts[i][j] += 1;
    });
  }

  /** Every cell from (fromI, fromJ) to (toI, toJ), going down and right, wrapping around the edges. */
  private forEachCellInRange(fromI: number, toI: number, fromJ: number, toJ: number, visit: (i: number, j: number) => void): void {
    let i = fromI;
    for (;;) {
      let j = fromJ;
      for (;;) {
        visit(i, j);
        if (j === toJ) {
          break;
        }
        j = this.board.addJ(j, 1);
      }
      if (i === toI) {
        break;
      }
      i = this.board.addI(i, 1);
    }
  }
}
