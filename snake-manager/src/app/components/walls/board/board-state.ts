/** What a board cell holds. Only walls (and free cells) are saved as the map's grid; the rest only lives in the editor. */
export enum eCell {
  Available = 0,
  Wall = 1,
  SnakeHead = 2,
  SnakeBody = 3,
  EnemyNormal = 4,
  EnemyErratic = 5
}

/** Temporary marks drawn over the board while editing: previews under the pointer and cells offered to the user. */
export enum eMark {
  None = -1,
  ToFree = 0,
  ToWall = 1,
  SnakeOption = 2,
  SnakePreview = 3,
  EnemyPreview = 4,
  EnemyDirectionOption = 5,
  EnemyDirectionPreview = 6,
  EnemyDirectionSelected = 7,
  FruitPointPreview = 8,
  FruitRangePreview = 9,
  ZonePreview = 10
}

export interface Cell {
  i: number;
  j: number;
}

export interface BoardDimensions {
  dimensionX: number;
  dimensionY: number;
}

/** The rectangle spanned by two corner cells, given in any order. */
export function rectangle(a: Cell, b: Cell): { fromI: number; toI: number; fromJ: number; toJ: number } {
  return {
    fromI: Math.min(a.i, b.i),
    toI: Math.max(a.i, b.i),
    fromJ: Math.min(a.j, b.j),
    toJ: Math.max(a.j, b.j)
  };
}

/**
 * The board shared by every editing tool. Rows are `i` (dimensionY), columns are `j` (dimensionX), and the board
 * wraps around at the edges, as it does in the game.
 *
 * The matrices are edited in place, so the views that show them must use the Default change detection strategy.
 */
export class BoardState {
  /** What is on each cell (eCell). */
  display: number[][] = [];
  /** What is drawn over each cell while editing (eMark). */
  marks: number[][] = [];

  /** `dimensions` is read on every use: the map's size object is updated in place by a resize. */
  constructor(private readonly dimensions: () => BoardDimensions) {}

  get dimX(): number {
    return this.dimensions().dimensionX;
  }

  get dimY(): number {
    return this.dimensions().dimensionY;
  }

  addI(i: number, n: number): number {
    return (i + n) % this.dimY;
  }

  subI(i: number, n: number): number {
    return (this.dimY + i - n) % this.dimY;
  }

  addJ(j: number, n: number): number {
    return (j + n) % this.dimX;
  }

  subJ(j: number, n: number): number {
    return (this.dimX + j - n) % this.dimX;
  }

  /** A new board-sized matrix filled with `value`. */
  matrix<T>(value: T): T[][] {
    return Array.from({ length: this.dimY }, () => new Array<T>(this.dimX).fill(value));
  }

  clearMarks(): void {
    for (let i = 0; i < this.marks.length; i++) {
      this.marks[i] = new Array(this.display[i].length).fill(eMark.None);
    }
  }

  /**
   * When the pointer leaves the board: drop the previews under it, but keep the cells offered to the user
   * (and, while an enemy is being placed or edited, that enemy's marks).
   */
  clearHoverMarks(keepEnemyMarks: boolean): void {
    for (const row of this.marks) {
      for (let j = 0; j < row.length; j++) {
        if (row[j] === eMark.SnakePreview) {
          row[j] = eMark.SnakeOption;
        } else if (row[j] === eMark.EnemyDirectionOption
          || (keepEnemyMarks && (row[j] === eMark.EnemyPreview || row[j] === eMark.EnemyDirectionSelected))) {
          // keep
        } else if (row[j] !== eMark.SnakeOption) {
          row[j] = eMark.None;
        }
      }
    }
  }
}

/** One editing tool (walls, snake, enemies or fruits): what a pointer does on the board while it is selected. */
export interface BoardTool {
  click(i: number, j: number): void;
  hover(i: number, j: number): void;
  leave(i: number, j: number): void;
  /** Only a few cells can be clicked right now (cursor hint). */
  readonly reducedSelection: boolean;
  /** Only free cells can be clicked right now (cursor hint). */
  readonly onlyFreeCellSelection: boolean;
}
