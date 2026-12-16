import { Coordinates } from 'src/app/models/coordinates';
import { BoardState, BoardTool, Cell, eCell, eMark } from '../board/board-state';

export enum eSnakeStage {
  /** No snake: the next click places the head. */
  Head = 1,
  /** Only the head is placed: the next click places the first body segment. */
  FirstSegment = 2,
  /** The snake has a body: further clicks extend it from the tail. */
  Segments = 3
}

interface Step {
  di: number;
  dj: number;
}

const RIGHT: Step = { di: 0, dj: 1 };
const LEFT: Step = { di: 0, dj: -1 };
const DOWN: Step = { di: 1, dj: 0 };
const UP: Step = { di: -1, dj: 0 };

/**
 * Places the snake: a head, then straight segments, each one starting at the current tail and running along its
 * row or column (wrapping around the board's edges) over free cells only.
 */
export class SnakeTool implements BoardTool {
  stage = eSnakeStage.Head;
  /** Head first, then each body cell in order. */
  list: Coordinates[] = [];
  /** The snake a resize rebuilds from. */
  snapshot: Coordinates[] = [];
  /** The cell new segments start from. */
  tail: Coordinates = null;

  constructor(private readonly board: BoardState, private readonly edited: () => void) {}

  get reducedSelection(): boolean {
    return this.stage !== eSnakeStage.Head;
  }

  get onlyFreeCellSelection(): boolean {
    return this.stage === eSnakeStage.Head;
  }

  click(i: number, j: number): void {
    const { display, marks } = this.board;
    if (this.stage === eSnakeStage.Head) {
      if (display[i][j] === eCell.Available) {
        this.tail = new Coordinates(i, j);
        display[i][j] = eCell.SnakeHead;
        this.stage = eSnakeStage.FirstSegment;
        this.offerCells();
        this.list = [new Coordinates(i, j)];
      }
    } else if (display[i][j] === eCell.Available && marks[i][j] === eMark.SnakePreview) {
      this.placeSegment(i, j);
      this.tail = new Coordinates(i, j);
      this.stage = eSnakeStage.Segments;
      this.offerCells();
      this.edited();
    }
  }

  hover(i: number, j: number): void {
    if (this.stage === eSnakeStage.Head) {
      this.board.marks[i][j] = eMark.SnakeOption;
    } else {
      this.previewSegment(i, j);
    }
  }

  leave(i: number, j: number): void {
    if (this.stage === eSnakeStage.Head) {
      this.board.marks[i][j] = eMark.None;
    }
  }

  /** Called when the snake tool is selected. */
  activate(): void {
    if (this.stage === eSnakeStage.Segments) {
      this.offerCells();
    }
  }

  /** Called when another tool is selected: a snake that is only a head is dropped. */
  deactivate(): void {
    if (this.stage === eSnakeStage.FirstSegment) {
      this.remove();
    } else {
      this.board.clearMarks();
    }
  }

  remove(): void {
    for (const row of this.board.display) {
      for (let j = 0; j < row.length; j++) {
        if (row[j] === eCell.SnakeHead || row[j] === eCell.SnakeBody) {
          row[j] = eCell.Available;
        }
      }
    }
    this.stage = eSnakeStage.Head;
    this.board.clearMarks();
    this.list = [];
  }

  /** `snake` is null when the map has none. The board must already hold the map's grid. */
  load(snake: Coordinates[] | null): void {
    if (snake?.length) {
      this.list = snake.map(c => new Coordinates(c.i, c.j));
      this.snapshot = [...this.list];
      this.stage = eSnakeStage.Segments;
      this.tail = new Coordinates(this.list[this.list.length - 1].i, this.list[this.list.length - 1].j);
      this.draw();
    } else {
      // reset, or a resize would bring back the snake of the previously loaded map
      this.list = [];
      this.snapshot = [];
      this.stage = eSnakeStage.Head;
      this.tail = null;
    }
  }

  takeSnapshot(): void {
    this.snapshot = [...this.list];
  }

  /** Keep the snake only if all of it still fits. `active`: the snake tool is selected. */
  resize(active: boolean): void {
    this.remove();
    const fits = !this.snapshot.some(c => c.i >= this.board.dimY || c.j >= this.board.dimX);
    this.list = fits ? [...this.snapshot] : [];
    if (this.list.length > 0) {
      this.stage = eSnakeStage.Segments;
      this.tail = this.list[this.list.length - 1];
      this.draw();
      if (active) {
        this.offerCells();
      }
    } else {
      this.stage = eSnakeStage.Head;
      this.tail = null;
    }
  }

  private draw(): void {
    const [head, ...body] = this.list;
    this.board.display[head.i][head.j] = eCell.SnakeHead;
    for (const c of body) {
      this.board.display[c.i][c.j] = eCell.SnakeBody;
    }
  }

  /** Offer every free cell in the tail's row and column, in each direction until something blocks it. */
  private offerCells(): void {
    this.board.clearMarks();
    for (const step of [RIGHT, LEFT, DOWN, UP]) {
      this.walkFromTail(step, (i, j) => {
        this.board.marks[i][j] = eMark.SnakeOption;
        return true;
      });
    }
  }

  private placeSegment(i: number, j: number): void {
    this.replaceMarksInTailLines(eMark.SnakeOption, eMark.None);
    this.markTowards({ i, j }, (ci, cj) => {
      this.board.display[ci][cj] = eCell.SnakeBody;
      this.list.push(new Coordinates(ci, cj));
    });
  }

  private previewSegment(i: number, j: number): void {
    this.replaceMarksInTailLines(eMark.SnakePreview, eMark.SnakeOption);
    if (this.board.marks[i][j] === eMark.SnakeOption) {
      this.markTowards({ i, j }, (ci, cj) => {
        this.board.marks[ci][cj] = eMark.SnakePreview;
      });
    }
  }

  private replaceMarksInTailLines(from: eMark, to: eMark): void {
    const { marks } = this.board;
    for (let i = 0; i < this.board.dimY; i++) {
      if (marks[i][this.tail.j] === from) {
        marks[i][this.tail.j] = to;
      }
    }
    for (let j = 0; j < this.board.dimX; j++) {
      if (marks[this.tail.i][j] === from) {
        marks[this.tail.i][j] = to;
      }
    }
  }

  /**
   * Mark the cells from the tail to `target` (in the tail's row or column). Of the two ways round the board,
   * take the one that reaches the target first without being blocked.
   */
  private markTowards(target: Cell, mark: (i: number, j: number) => void): void {
    let forward: Step;
    let backward: Step;
    if (target.i === this.tail.i) {
      [forward, backward] = [RIGHT, LEFT];
    } else if (target.j === this.tail.j) {
      [forward, backward] = [DOWN, UP];
    } else {
      return;
    }
    const isTarget = (c: Cell) => c.i === target.i && c.j === target.j;
    const free = (c: Cell) => this.board.display[c.i][c.j] === eCell.Available;
    const markUntilTarget = (i: number, j: number) => {
      mark(i, j);
      return !isTarget({ i, j });
    };
    for (let k = 1; k < this.lineLength(forward); k++) {
      const ahead = this.stepFromTail(forward, k);
      const behind = this.stepFromTail(backward, k);
      if (!free(ahead) || isTarget(behind)) {
        this.walkFromTail(backward, markUntilTarget);
        return;
      }
      if (!free(behind) || isTarget(ahead)) {
        this.walkFromTail(forward, markUntilTarget);
        return;
      }
    }
  }

  /** Visit the free cells from the tail in one direction, until a cell is not free or `visit` returns false. */
  private walkFromTail(step: Step, visit: (i: number, j: number) => boolean): void {
    for (let k = 1; k < this.lineLength(step); k++) {
      const c = this.stepFromTail(step, k);
      if (this.board.display[c.i][c.j] !== eCell.Available || !visit(c.i, c.j)) {
        return;
      }
    }
  }

  private lineLength(step: Step): number {
    return step.di !== 0 ? this.board.dimY : this.board.dimX;
  }

  /** The cell `k` steps from the tail, wrapping around the edges. */
  private stepFromTail(step: Step, k: number): Cell {
    const b = this.board;
    return {
      i: step.di > 0 ? b.addI(this.tail.i, k) : step.di < 0 ? b.subI(this.tail.i, k) : this.tail.i,
      j: step.dj > 0 ? b.addJ(this.tail.j, k) : step.dj < 0 ? b.subJ(this.tail.j, k) : this.tail.j
    };
  }
}
