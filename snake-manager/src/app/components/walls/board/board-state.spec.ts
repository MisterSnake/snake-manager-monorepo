import { BoardState, eCell, eMark, rectangle } from './board-state';
import { WallsTool, eWallTool } from '../tools/walls-tool';
import { SnakeTool } from '../tools/snake-tool';

// Plain classes: no TestBed needed.
function boardOf(dimensionX: number, dimensionY: number): BoardState {
  const board = new BoardState(() => ({ dimensionX, dimensionY }));
  board.display = board.matrix(eCell.Available);
  board.marks = board.matrix(eMark.None);
  return board;
}

describe('BoardState', () => {
  it('wraps around the edges', () => {
    const board = boardOf(5, 3);
    expect([board.addI(2, 1), board.subI(0, 1), board.addJ(4, 1), board.subJ(0, 2)]).toEqual([0, 2, 0, 3]);
  });

  it('builds a rectangle from corners given in any order', () => {
    expect(rectangle({ i: 3, j: 1 }, { i: 1, j: 4 })).toEqual({ fromI: 1, toI: 3, fromJ: 1, toJ: 4 });
  });

  it('keeps offered cells but drops previews when the pointer leaves the board', () => {
    const board = boardOf(4, 1);
    board.marks[0] = [eMark.SnakePreview, eMark.SnakeOption, eMark.ToWall, eMark.EnemyPreview];

    board.clearHoverMarks(false);

    expect(board.marks[0]).toEqual([eMark.SnakeOption, eMark.SnakeOption, eMark.None, eMark.None]);
  });

  it('keeps the enemy marks while an enemy is being edited', () => {
    const board = boardOf(3, 1);
    board.marks[0] = [eMark.EnemyPreview, eMark.EnemyDirectionSelected, eMark.EnemyDirectionOption];

    board.clearHoverMarks(true);

    expect(board.marks[0]).toEqual([eMark.EnemyPreview, eMark.EnemyDirectionSelected, eMark.EnemyDirectionOption]);
  });
});

describe('WallsTool', () => {
  it('leaves snake and enemy cells alone when inverting a range', () => {
    const board = boardOf(4, 1);
    board.display[0] = [eCell.Wall, eCell.SnakeHead, eCell.Available, eCell.EnemyNormal];
    const edited = vi.fn();
    const walls = new WallsTool(board, edited);

    walls.setMode(eWallTool.InvertRange);
    walls.click(0, 0);
    walls.click(0, 3);

    expect(board.display[0]).toEqual([eCell.Available, eCell.SnakeHead, eCell.Wall, eCell.EnemyNormal]);
    expect(edited).toHaveBeenCalledTimes(1);
  });

  it('rebuilds a larger board from its snapshot, with free new cells', () => {
    let size = { dimensionX: 2, dimensionY: 1 };
    const board = new BoardState(() => size);
    const walls = new WallsTool(board, () => undefined);
    walls.load([[eCell.Wall, eCell.Available]]);

    size = { dimensionX: 3, dimensionY: 2 };
    walls.resize();

    expect(board.display).toEqual([[eCell.Wall, eCell.Available, eCell.Available], [eCell.Available, eCell.Available, eCell.Available]]);
    expect(board.marks).toEqual(board.matrix(eMark.None));
  });
});

describe('SnakeTool', () => {
  it('stops offering cells at a wall, in each direction', () => {
    const board = boardOf(5, 1);
    board.display[0][3] = eCell.Wall;
    const snake = new SnakeTool(board, () => undefined);

    snake.click(0, 1);

    // right: 2, then the wall at 3; left (wrapping): 0, 4, then the wall at 3
    expect(board.marks[0]).toEqual([eMark.SnakeOption, eMark.None, eMark.SnakeOption, eMark.None, eMark.SnakeOption]);
  });
});
