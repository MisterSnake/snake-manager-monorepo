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

/** The sides that meet at each corner of a cell, clockwise from the top left. */
export const CORNERS = [HIGHLIGHT_TOP | HIGHLIGHT_LEFT, HIGHLIGHT_TOP | HIGHLIGHT_RIGHT, HIGHLIGHT_BOTTOM | HIGHLIGHT_RIGHT, HIGHLIGHT_BOTTOM | HIGHLIGHT_LEFT];
/** The corners of the region itself, in the same order: sides of two regions may also meet in a cell. */
export const ROUNDED = [32, 64, 128, 256];

/** From a cell going down and right to another, wrapping around the board's edges when it ends before it begins. */
export interface Region { fromI: number; toI: number; fromJ: number; toJ: number }

/**
 * The flags of a cell of a region. Its sides are where it begins and ends: one that wraps around the board's edges is still
 * one region, open at those edges.
 */
export function outlineSides(region: Region, i: number, j: number): number {
  const sides = (i === region.fromI ? HIGHLIGHT_TOP : 0) | (j === region.toJ ? HIGHLIGHT_RIGHT : 0)
    | (i === region.toI ? HIGHLIGHT_BOTTOM : 0) | (j === region.fromJ ? HIGHLIGHT_LEFT : 0);
  return CORNERS.reduce((flags, corner, k) => (sides & corner) === corner ? flags | ROUNDED[k] : flags, HIGHLIGHT_IN | sides);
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
  /** The sides and corners of the fruit ranges on each cell, together, as in `highlight`. */
  rangeOutline: number[][] = [];
  /** How many fruit ranges have a corner at each corner of a cell (as in `CORNERS`); null: none. */
  rangeCorners: (number[] | null)[][] = [];
  /** On the last cell of each range that holds more than one item, how many (one number per range that ends there). */
  sharedRanges: (number[] | null)[][] = [];
  /** The range last previewed: that of the `FruitRangePreview` marks, while there are some. */
  preview: Region | null = null;
  /** The item selected, in the fruit list and on the board, if it is still in the list. */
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
        this.add(new FruitData(i, j));
        this.toastr.success('Fruit created at the selected point', 'Fruit Created!');
        this.edited();
      }
    } else if (this.rangeStart === null) {
      this.rangeStart = new Coordinates(i, j);
    } else {
      this.add(new FruitData(this.rangeStart.i, this.rangeStart.j, true, i, j));
      this.toastr.success('Fruit created in the selected range', 'Fruit Created!');
      this.edited();
      this.rangeStart = null;
    }
  }

  /** Adds an item placed on the board, and selects it. */
  private add(fruit: FruitData): void {
    this.list.push(fruit);
    this.selected = fruit;
    this.draw();
  }

  hover(i: number, j: number): void {
    if (this.mode === eFruitMode.Point) {
      if (this.board.display[i][j] === eCell.Available) {
        this.board.marks[i][j] = eMark.FruitPointPreview;
      }
    } else if (this.rangeStart === null) {
      this.board.marks[i][j] = eMark.FruitRangePreview;
      this.preview = { fromI: i, toI: i, fromJ: j, toJ: j };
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
    const ranges = new Map<string, { region: Region; items: number }>();
    for (const fruit of this.list) {
      const place = this.placeOf(fruit);
      if (place === null && fruit.calculatedPosition) {
        notDrawn.add(fruit.id);
      }
      if (place?.kind === 'point') {
        this.pointCounts[place.i][place.j] += fruit.repeat ?? 1;
      } else if (place?.kind === 'range') {
        this.countRange(place);
        const key = [place.fromI, place.toI, place.fromJ, place.toJ].join();
        ranges.set(key, { region: place, items: (ranges.get(key)?.items ?? 0) + (fruit.repeat ?? 1) });
      }
    }
    for (const { region: { toI, toJ }, items } of ranges.values()) {
      if (items > 1) {
        this.sharedRanges[toI][toJ] = [...this.sharedRanges[toI][toJ] ?? [], items];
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
    this.highlight = this.board.matrix(0);
    if (this.selected === null || !this.list.includes(this.selected)) {
      return;
    }
    const place = this.placeOf(this.selected);
    if (place?.kind === 'point') {
      this.highlight = this.outlineOf({ fromI: place.i, toI: place.i, fromJ: place.j, toJ: place.j });
    } else if (place?.kind === 'range') {
      this.highlight = this.outlineOf(place);
    }
  }

  /** The cells of a region: 0 outside it, else `HIGHLIGHT_IN` plus the sides on its outline. */
  private outlineOf(region: Region): number[][] {
    const outline = this.board.matrix(0);
    this.forEachCellInRange(region.fromI, region.toI, region.fromJ, region.toJ, (i, j) => {
      outline[i][j] = outlineSides(region, i, j);
    });
    return outline;
  }

  private clearCounts(): void {
    this.pointCounts = this.board.matrix(0);
    this.rangeCounts = this.board.matrix(0);
    this.rangeCorners = this.board.matrix(null);
    this.rangeOutline = this.board.matrix(0);
    this.sharedRanges = this.board.matrix(null);
  }

  /** Mark the range from `rangeStart` to the cell under the pointer (wrapping around the edges). */
  private previewRange(i: number, j: number): void {
    this.board.clearMarks();
    // only called while a range is being drawn
    if (this.rangeStart === null) {
      return;
    }
    this.preview = { fromI: this.rangeStart.i, toI: i, fromJ: this.rangeStart.j, toJ: j };
    this.forEachCellInRange(this.rangeStart.i, i, this.rangeStart.j, j, (ri, rj) => {
      this.board.marks[ri][rj] = eMark.FruitRangePreview;
    });
  }

  private countRange(region: Region): void {
    this.board.clearMarks();
    this.outlineOf(region).forEach((row, i) => row.forEach((flags, j) => {
      if (flags === 0) {
        return;
      }
      this.rangeCounts[i][j] += 1;
      this.rangeOutline[i][j] |= flags;
      if (CORNERS.some(corner => (flags & corner) === corner)) {
        const counts = this.rangeCorners[i][j] ?? CORNERS.map(() => 0);
        this.rangeCorners[i][j] = counts.map((count, k) => (flags & CORNERS[k]) === CORNERS[k] ? count + 1 : count);
      }
    }));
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
