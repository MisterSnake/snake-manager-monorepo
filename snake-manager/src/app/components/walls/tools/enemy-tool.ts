import { eDirection } from 'src/app/enums/eDirection';
import { eEmitEvent } from 'src/app/enums/eEmitEvent';
import { eEnemyType } from 'src/app/enums/eEnemyType';
import { eSelectButton } from 'src/app/enums/eSelectButton';
import { Coordinates } from 'src/app/models/coordinates';
import { EmitEvent } from 'src/app/models/EmitEvent';
import { EnemyCandidates } from 'src/app/models/EnemyCandidates';
import { EnemyData } from 'src/app/models/EnemyData';
import { EnemyDefinitions } from 'src/app/models/enemyDefinitions';
import { EventBusService } from 'src/app/services/event-bus.service';
import { OptionButtonService } from 'src/app/services/option-button.service';
import { BoardState, BoardTool, eCell, eMark } from '../board/board-state';

/** A bit per direction, for the cells that enemies face. */
export const DIRECTION_FLAGS: Readonly<Record<eDirection, number>> = {
  [eDirection.up]: 1, [eDirection.down]: 2, [eDirection.left]: 4, [eDirection.right]: 8
};

export enum eEnemyStage {
  /** The next click places a new enemy, or selects an existing one. */
  Placing = 1,
  /** A new enemy's cell is chosen; it is created when its direction is chosen. */
  Configuring = 2,
  /** An enemy is selected: its type and direction can be changed, or it can be removed. */
  Selected = 3
}

/** The four cells next to an enemy (wrapping around the edges): the directions it can face. */
interface CrossCells {
  iPlus: number;
  iMinus: number;
  jPlus: number;
  jMinus: number;
}

export interface EnemyToolCallbacks {
  /** An edit that a resize must keep. */
  edited(): void;
  /** Show the form as changed (Save/Cancel). */
  touched(): void;
}

/** Places enemies, each with a type (normal or erratic) and the direction it starts in. */
export class EnemyTool implements BoardTool {
  stage = eEnemyStage.Placing;
  /** The cell of the enemy being placed or edited. */
  pending: Coordinates | null = null;
  /** The enemy being edited (after it is created). */
  selected: EnemyData | null = null;
  list: EnemyData[] = [];
  /** The enemies a resize rebuilds from. */
  snapshot: EnemyData[] = [];
  /** The directions of the enemies that face each cell (`DIRECTION_FLAGS`; each comes from a different neighbour). */
  facing: number[][] = [];

  readonly types = [eSelectButton.EnemyTypeNormal, eSelectButton.EnemyTypeRandom];
  selectedType: eSelectButton = eSelectButton.EnemyTypeNormal;
  readonly directions = [eSelectButton.Up, eSelectButton.Down, eSelectButton.Left, eSelectButton.Right];
  selectedDirection: eSelectButton = eSelectButton.SelectEnemyDirection;

  constructor(
    private readonly board: BoardState,
    private readonly callbacks: EnemyToolCallbacks,
    private readonly buttons: OptionButtonService,
    private readonly eventBus: EventBusService
  ) {}

  get isEditing(): boolean {
    return this.stage === eEnemyStage.Configuring || this.stage === eEnemyStage.Selected;
  }

  get reducedSelection(): boolean {
    return this.isEditing;
  }

  get onlyFreeCellSelection(): boolean {
    return this.stage === eEnemyStage.Placing;
  }

  click(i: number, j: number): void {
    const { display, marks } = this.board;
    switch (this.stage) {
      case eEnemyStage.Placing:
        if (display[i][j] === eCell.Available) {
          this.startPlacing(i, j);
        } else if (display[i][j] === eCell.EnemyNormal || display[i][j] === eCell.EnemyErratic) {
          this.edit(i, j);
        }
        break;
      case eEnemyStage.Configuring:
        if (marks[i][j] === eMark.EnemyDirectionPreview) {
          this.setDirectionFromBoard(i, j);
          this.callbacks.edited();
        }
        break;
      case eEnemyStage.Selected:
        if (marks[i][j] === eMark.EnemyDirectionPreview) {
          this.setDirectionFromBoard(i, j);
          this.callbacks.edited();
        } else if (marks[i][j] === eMark.None) {
          this.finishEditing();
        }
        break;
    }
  }

  hover(i: number, j: number): void {
    const { display, marks } = this.board;
    if (this.stage === eEnemyStage.Placing) {
      if (display[i][j] === eCell.Available) {
        marks[i][j] = eMark.EnemyPreview;
      }
    } else if (marks[i][j] === eMark.EnemyDirectionOption) {
      marks[i][j] = eMark.EnemyDirectionPreview;
    }
  }

  leave(i: number, j: number): void {
    const { marks } = this.board;
    if (this.stage === eEnemyStage.Placing) {
      marks[i][j] = eMark.None;
    } else if (marks[i][j] === eMark.EnemyDirectionPreview) {
      marks[i][j] = eMark.EnemyDirectionOption;
    }
  }

  /** The direction dropdown. */
  changeDirection(option: eSelectButton): void {
    // the dropdown only shows while an enemy is pending
    if (this.pending === null) {
      return;
    }
    const cross = this.crossCells(this.pending.i, this.pending.j);
    const { direction, i, j } = this.directionFromDropDown(option, this.pending, cross);
    this.setDirection(direction, i, j, cross);
  }

  /** The type dropdown. */
  changeType(type: eSelectButton): void {
    this.selectedType = type;
    this.drawPending();
    if (this.stage === eEnemyStage.Selected && this.selected !== null) {
      this.selected.enemyType = this.buttons.getEnemyType(type);
    }
    this.syncCount(eEnemyType.normal);
    this.syncCount(eEnemyType.erratic);
  }

  /** Done/Cancel. */
  finishEditing(): void {
    if (this.selected !== null) {
      this.markDirection(this.selected);
    }
    this.stage = eEnemyStage.Placing;
    this.selected = null;
    this.pending = null;
    this.board.clearMarks();
    this.callbacks.touched();
  }

  /** The trash button. */
  removeSelected(): void {
    const enemy = this.selected;
    const index = enemy === null ? -1 : this.list.indexOf(enemy);
    if (enemy !== null && index > -1) {
      this.board.display[enemy.coordinates.i][enemy.coordinates.j] = eCell.Available;
      this.list.splice(index, 1);
      // no markDirection(enemy, true): a selected enemy's direction is not marked: edit() unmarked it, and a new one
      // is only marked by finishEditing()
      this.selected = null;
      this.pending = null;
      this.stage = eEnemyStage.Placing;
      this.board.clearMarks();
      this.callbacks.touched();
      this.syncCount(enemy.enemyType);
    }
  }

  load(definitions: EnemyDefinitions): void {
    // a Cancel can come in the middle of an edit
    this.pending = null;
    this.selected = null;
    this.stage = eEnemyStage.Placing;
    if (definitions.defineEnemyCandidates) {
      // clone: the editor must never mutate the model's EnemyData before Save
      this.list = [
        ...(definitions.normalEnemyList?.enemyList ?? []).map(e => e.clone()),
        ...(definitions.erraticEnemyList?.enemyList ?? []).map(e => e.clone())
      ];
      this.snapshot = this.list.map(e => e.clone());
      this.draw();
    } else {
      // reset, or a Save or resize would bring back cancelled enemies or the previous map's
      this.clear();
      this.resetDirections();
    }
  }

  clear(): void {
    this.list = [];
    this.snapshot = [];
  }

  save(definitions: EnemyDefinitions): void {
    // enemies placed by a template are not on the board: they stay as they were
    const normalTemplated = definitions.normalEnemyList?.templatedEntries ?? [];
    const erraticTemplated = definitions.erraticEnemyList?.templatedEntries ?? [];
    definitions.normalEnemyList = new EnemyCandidates(eEnemyType.normal);
    definitions.erraticEnemyList = new EnemyCandidates(eEnemyType.erratic);
    definitions.normalEnemyList.templatedEntries = normalTemplated;
    definitions.erraticEnemyList.templatedEntries = erraticTemplated;
    definitions.normalEnemyList.enemyList = this.list.filter(x => x.enemyType === eEnemyType.normal).map(e => e.clone());
    definitions.erraticEnemyList.enemyList = this.list.filter(x => x.enemyType === eEnemyType.erratic).map(e => e.clone());
  }

  takeSnapshot(): void {
    this.snapshot = [...this.list];
  }

  /** Keep the enemies that still fit. The board must already be rebuilt at the new size. */
  resize(): void {
    this.pending = null;
    this.selected = null;
    this.stage = eEnemyStage.Placing;
    this.list = this.snapshot.filter(e => e.coordinates.i < this.board.dimY && e.coordinates.j < this.board.dimX);
    this.draw();
  }

  private draw(): void {
    for (const enemy of this.list) {
      this.board.display[enemy.coordinates.i][enemy.coordinates.j] =
        enemy.enemyType === eEnemyType.normal ? eCell.EnemyNormal : eCell.EnemyErratic;
    }
    this.resetDirections();
    for (const enemy of this.list) {
      this.markDirection(enemy);
    }
  }

  private startPlacing(i: number, j: number): void {
    const { marks } = this.board;
    const cross = this.crossCells(i, j);
    marks[i][j] = eMark.EnemyPreview;
    marks[cross.iPlus][j] = eMark.EnemyDirectionOption;
    marks[cross.iMinus][j] = eMark.EnemyDirectionOption;
    marks[i][cross.jPlus] = eMark.EnemyDirectionOption;
    marks[i][cross.jMinus] = eMark.EnemyDirectionOption;
    this.pending = new Coordinates(i, j);
    this.stage = eEnemyStage.Configuring;
    this.selectedDirection = eSelectButton.SelectEnemyDirection;
  }

  private edit(i: number, j: number): void {
    const enemy = this.list.find(x => x.coordinates.i === i && x.coordinates.j === j);
    if (enemy === undefined) {
      return;
    }
    this.stage = eEnemyStage.Selected;
    this.selected = enemy;
    this.markDirection(enemy, true);
    this.pending = new Coordinates(i, j);
    this.selectedType = this.buttons.getEnemyTypeButton(enemy.enemyType);
    this.drawPending();
    this.showDirection(enemy.direction);
    this.changeDirection(this.selectedDirection);
  }

  private setDirectionFromBoard(i: number, j: number): void {
    if (this.pending === null) {
      return;
    }
    const cross = this.crossCells(this.pending.i, this.pending.j);
    const direction = this.directionFromBoard(i, j, cross);
    if (direction === null) {
      return;
    }
    this.setDirection(direction, i, j, cross);
    this.showDirection(direction);
  }

  /** Set the pending enemy's direction (the cell it faces is `i`, `j`); a new enemy is created here. */
  private setDirection(direction: eDirection, i: number, j: number, cross: CrossCells): void {
    const { marks } = this.board;
    const p = this.pending;
    if (p === null) {
      return;
    }
    this.drawPending();
    marks[cross.iPlus][p.j] = eMark.EnemyDirectionOption;
    marks[cross.iMinus][p.j] = eMark.EnemyDirectionOption;
    marks[p.i][cross.jPlus] = eMark.EnemyDirectionOption;
    marks[p.i][cross.jMinus] = eMark.EnemyDirectionOption;
    marks[i][j] = eMark.EnemyDirectionSelected;
    if (this.stage === eEnemyStage.Configuring) {
      const enemy = new EnemyData(p.i, p.j, direction, this.buttons.getEnemyType(this.selectedType));
      this.list.push(enemy);
      this.selected = enemy;
      this.stage = eEnemyStage.Selected;
      this.syncCount(enemy.enemyType);
    } else if (this.selected !== null) {
      this.selected.direction = direction;
    }
  }

  /** Show the direction in the dropdown. */
  private showDirection(direction: eDirection): void {
    switch (direction) {
      case eDirection.up:
        this.selectedDirection = eSelectButton.Up;
        break;
      case eDirection.down:
        this.selectedDirection = eSelectButton.Down;
        break;
      case eDirection.left:
        this.selectedDirection = eSelectButton.Left;
        break;
      case eDirection.right:
        this.selectedDirection = eSelectButton.Right;
        break;
    }
  }

  private crossCells(i: number, j: number): CrossCells {
    return {
      iPlus: this.board.addI(i, 1),
      iMinus: this.board.subI(i, 1),
      jPlus: this.board.addJ(j, 1),
      jMinus: this.board.subJ(j, 1)
    };
  }

  /** The direction towards cell `i`, `j`, or null when it is not one of the four cells around the enemy. */
  private directionFromBoard(i: number, j: number, cross: CrossCells): eDirection | null {
    if (i === cross.iPlus) {
      return eDirection.down;
    } else if (i === cross.iMinus) {
      return eDirection.up;
    } else if (j === cross.jPlus) {
      return eDirection.right;
    } else if (j === cross.jMinus) {
      return eDirection.left;
    }
    return null;
  }

  private directionFromDropDown(option: eSelectButton, pending: Coordinates, cross: CrossCells): { direction: eDirection; i: number; j: number } {
    const result = { direction: eDirection.down, i: pending.i, j: pending.j };
    switch (option) {
      case eSelectButton.Up:
        result.i = cross.iMinus;
        result.direction = eDirection.up;
        break;
      case eSelectButton.Down:
        result.i = cross.iPlus;
        result.direction = eDirection.down;
        break;
      case eSelectButton.Left:
        result.j = cross.jMinus;
        result.direction = eDirection.left;
        break;
      case eSelectButton.Right:
        result.j = cross.jPlus;
        result.direction = eDirection.right;
        break;
    }
    return result;
  }

  /** Paint the pending enemy's cell with the selected type. */
  private drawPending(): void {
    if (this.pending === null) {
      return;
    }
    const { i, j } = this.pending;
    switch (this.selectedType) {
      case eSelectButton.EnemyTypeNormal:
        this.board.display[i][j] = eCell.EnemyNormal;
        return;
      case eSelectButton.EnemyTypeRandom:
        this.board.display[i][j] = eCell.EnemyErratic;
        return;
    }
  }

  /** Tell the enemy quantities editor how many enemies of this type are on the board. */
  private syncCount(enemyType: eEnemyType): void {
    const event = enemyType === eEnemyType.normal
      ? eEmitEvent.changeBoardDefinedNormalEnemies
      : eEmitEvent.changeBoardDefinedRandomEnemies;
    this.eventBus.emit(new EmitEvent(event, this.list.filter(x => x.enemyType === enemyType).length));
  }

  private resetDirections(): void {
    this.facing = this.board.matrix(0);
  }

  /** Mark (or, with `remove`, unmark) the cell the enemy faces. */
  private markDirection(enemy: EnemyData, remove = false): void {
    const { i, j } = enemy.coordinates;
    const cross = this.crossCells(i, j);
    const flag = DIRECTION_FLAGS[enemy.direction];
    const mark = (row: number, column: number) => {
      this.facing[row][column] = remove ? this.facing[row][column] & ~flag : this.facing[row][column] | flag;
    };
    switch (enemy.direction) {
      case eDirection.down:
        mark(cross.iPlus, j);
        break;
      case eDirection.up:
        mark(cross.iMinus, j);
        break;
      case eDirection.right:
        mark(i, cross.jPlus);
        break;
      case eDirection.left:
        mark(i, cross.jMinus);
        break;
    }
  }
}
