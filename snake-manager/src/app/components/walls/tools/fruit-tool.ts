import { ToastrService } from 'ngx-toastr';
import { Coordinates } from 'src/app/models/coordinates';
import { FruitData } from 'src/app/models/FruitData';
import { MapRange } from 'src/app/models/MapRange';
import { KnownValues, evaluateKnown } from 'src/app/models/evaluateKnown';
import { isEditableExpression } from 'src/app/utils';
import { BoardState, BoardTool, eCell, eMark } from '../board/board-state';

export enum eFruitMode {
  /** A fruit always appears on one cell. */
  Point = 1,
  /** A fruit appears anywhere in a rectangle (first corner, then second corner). */
  Range = 2
}

/** Flags of a highlighted cell (see FruitTool.highlight): in the selected item, and the sides on its outline. */
export const HIGHLIGHT_IN = 1;
export const HIGHLIGHT_TOP = 2;
export const HIGHLIGHT_RIGHT = 4;
export const HIGHLIGHT_BOTTOM = 8;
export const HIGHLIGHT_LEFT = 16;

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
  /** The item selected in the fruit list, if it is still in the list. */
  selected: FruitData | null = null;
  /**
   * The cells of the selected item's point or region, highlighted on the board: 0 for a cell outside it, else
   * `HIGHLIGHT_IN` plus the `HIGHLIGHT_*` sides on the region's outline (all four for a point).
   */
  highlight: number[][] = [];
  /** The ids of the items with a calculated position that is not drawn; replaced on every draw. */
  notDrawn: ReadonlySet<string> = new Set();
  /** The map's level (1 for the first), for calculated positions. */
  level: number | null = null;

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
      this.drawHighlight();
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
    const notDrawn = new Set<string>();
    for (const fruit of this.list) {
      const place = this.placeOf(fruit);
      if (place === null && fruit.calculatedPosition) {
        notDrawn.add(fruit.id);
      }
      if (place?.kind === 'point') {
        this.pointCounts[place.i][place.j] += fruit.repeat ?? 1;
      } else if (place?.kind === 'range') {
        this.countRange(place.fromI, place.toI, place.fromJ, place.toJ);
      }
    }
    this.notDrawn = notDrawn;
    this.drawHighlight();
  }

  /** Selects an item of the list (null: none), to highlight its point or region. */
  select(fruit: FruitData | null): void {
    this.selected = fruit;
    this.drawHighlight();
  }

  /** What the editor knows of the values a calculated position can use. */
  get known(): KnownValues {
    return { level: this.level, width: this.board.dimX, height: this.board.dimY };
  }

  /**
   * Where an item is drawn: one cell, a region (a free axis spans the board), or nowhere (free on both axes, or a
   * calculated position that only the game knows or that falls outside the board). A template-based item is drawn
   * where the engine puts it, on the axes it leaves free.
   */
  private placeOf(fruit: FruitData): { kind: 'point'; i: number; j: number } | { kind: 'range'; fromI: number; toI: number; fromJ: number; toJ: number } | null {
    const rows = this.axisOf(fruit.iPoint, fruit.iRange, fruit.templated['y'], fruit.resolvedI, this.board.dimY);
    const columns = this.axisOf(fruit.jPoint, fruit.jRange, fruit.templated['x'], fruit.resolvedJ, this.board.dimX);
    if (fruit.resolvedUnknown || rows === null || columns === null || (rows === 'free' && columns === 'free')) {
      return null;
    }
    if (rows !== 'free' && columns !== 'free' && rows.point && columns.point) {
      return { kind: 'point', i: rows.from, j: columns.from };
    }
    const [fromI, toI] = rows === 'free' ? [0, this.board.dimY - 1] : [rows.from, rows.to];
    const [fromJ, toJ] = columns === 'free' ? [0, this.board.dimX - 1] : [columns.from, columns.to];
    return { kind: 'range', fromI, toI, fromJ, toJ };
  }

  /** The cells an item takes on one axis: 'free' (all of them), or null when it cannot be drawn. */
  private axisOf(point: number | null, range: MapRange | null, kept: unknown, resolved: number | null, size: number):
    { point: boolean; from: number; to: number } | 'free' | null {
    const inside = (value: number | null) => value !== null && value >= 0 && value < size;
    if (range !== null) {
      const end = (key: 'from' | 'to', fallback: number) => {
        const expression = range.templated[key];
        return isEditableExpression(expression) ? evaluateKnown(expression, this.known) : range[key] ?? fallback;
      };
      const from = end('from', 0);
      const to = end('to', size - 1);
      return from !== null && to !== null && inside(from) && inside(to) ? { point: false, from, to } : null;
    }
    const value = point ?? (isEditableExpression(kept) ? evaluateKnown(kept, this.known) : resolved);
    if (value !== null && inside(value)) {
      return { point: true, from: value, to: value };
    }
    return value === null && !isEditableExpression(kept) ? 'free' : null;
  }

  /** Marks the cells of the selected item; nothing when it is no longer in the list (a Cancel or reload replaces the items). */
  private drawHighlight(): void {
    const inside = this.board.matrix(0).map(row => row.map(() => false));
    this.highlight = this.board.matrix(0);
    if (this.selected === null || !this.list.includes(this.selected)) {
      return;
    }
    const place = this.placeOf(this.selected);
    if (place?.kind === 'point') {
      inside[place.i][place.j] = true;
    } else if (place?.kind === 'range') {
      this.forEachCellInRange(place.fromI, place.toI, place.fromJ, place.toJ, (i, j) => {
        inside[i][j] = true;
      });
    }
    // a side is on the outline when the cell next to it, as drawn (a wrapped region is split at the board's edges), is outside
    const isIn = (i: number, j: number) => inside[i]?.[j] === true;
    for (let i = 0; i < inside.length; i++) {
      for (let j = 0; j < inside[i].length; j++) {
        if (inside[i][j]) {
          this.highlight[i][j] = HIGHLIGHT_IN
            | (isIn(i - 1, j) ? 0 : HIGHLIGHT_TOP) | (isIn(i, j + 1) ? 0 : HIGHLIGHT_RIGHT)
            | (isIn(i + 1, j) ? 0 : HIGHLIGHT_BOTTOM) | (isIn(i, j - 1) ? 0 : HIGHLIGHT_LEFT);
        }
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
