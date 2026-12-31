import { PICTURE_HEIGHT, PICTURE_WIDTH } from './map-picture';

/** The most that a map can be enlarged, from the size at which it is whole in the image. */
export const MAX_ZOOM = 4;
/** The least pixels of a cell when a framing starts, where the zoom allows it. */
const START_CELL = 32;

/** What an image shows of a board: how much larger than whole, and the point of the board in the center, from 0 to 1. */
export interface Framing {
  zoom: number;
  x: number;
  y: number;
}

/** The size of the drawing of a board. */
export interface BoardSize {
  width: number;
  height: number;
}

export const WHOLE_MAP: Framing = { zoom: 1, x: 0.5, y: 0.5 };

const between = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const wholeScale = ({ width, height }: BoardSize) => Math.min(PICTURE_WIDTH / width, PICTURE_HEIGHT / height);

/** Where one side of the board starts: centered while it fits, and without an empty side otherwise. */
const start = (size: number, room: number, center: number) =>
  size <= room ? (room - size) / 2 : between(room / 2 - center * size, room - size, 0);

/** Where the board goes in the image, in its pixels. */
export function placeOf(board: BoardSize, { zoom, x, y }: Framing) {
  const scale = wholeScale(board) * between(zoom, 1, MAX_ZOOM);
  const width = board.width * scale;
  const height = board.height * scale;
  return { left: start(width, PICTURE_WIDTH, x), top: start(height, PICTURE_HEIGHT, y), width, height };
}

/** The same place, with the center that is really shown: what is asked for beyond the edge is not kept. */
function corrected(board: BoardSize, framing: Framing): Framing {
  const { left, top, width, height } = placeOf(board, framing);
  return { zoom: between(framing.zoom, 1, MAX_ZOOM), x: (PICTURE_WIDTH / 2 - left) / width, y: (PICTURE_HEIGHT / 2 - top) / height };
}

/** The board moved by these pixels of the image. */
export function moved(board: BoardSize, framing: Framing, right: number, down: number): Framing {
  const { width, height } = placeOf(board, framing);
  return corrected(board, { ...framing, x: framing.x - right / width, y: framing.y - down / height });
}

/** Another zoom, with what is at that point of the image (its center) still there, unless an edge prevents it. */
export function zoomed(board: BoardSize, framing: Framing, zoom: number, at = { x: PICTURE_WIDTH / 2, y: PICTURE_HEIGHT / 2 }): Framing {
  const before = placeOf(board, framing);
  const after = placeOf(board, { ...framing, zoom });
  const center = (point: number, side: number, size: number, newSize: number, room: number) => (point - side) / size + (room / 2 - point) / newSize;
  return corrected(board, {
    zoom,
    x: center(at.x, before.left, before.width, after.width, PICTURE_WIDTH),
    y: center(at.y, before.top, before.height, after.height, PICTURE_HEIGHT)
  });
}

/** Whole, or zoomed on the center when the cells of a board with those columns would be small. */
export function startFraming(board: BoardSize, columns: number): Framing {
  const cell = board.width * wholeScale(board) / columns;
  return corrected(board, { ...WHOLE_MAP, zoom: Number.isFinite(cell) && cell > 0 ? START_CELL / cell : 1 });
}
