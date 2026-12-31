import type { SnakeEngine } from './engine-loader.service';
import { Framing, placeOf } from './picture-framing';

/** The size of a preview image, in pixels, and the most bytes it can have: what the API accepts. */
export const PICTURE_WIDTH = 800;
export const PICTURE_HEIGHT = 500;
export const PICTURE_MAX_BYTES = 100 * 1024;

/** Around the board, where it does not have the proportions of the image: `--ed-deep`, the site's dark blue. */
const SURROUND = '#0f1b38';
const QUALITIES = [0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1];

/** How many times larger than the image a map is drawn, so that an area of it is sharp. Less where memory is short. */
const drawingScale = () => globalThis.matchMedia?.('(pointer: coarse)').matches ? 3 : 4;

/**
 * The whole board of a map (1 = first) as it is when it starts on desktop, larger than the image. It blocks the page
 * while it draws, and throws when the map cannot be drawn.
 */
export function drawMap(draw: SnakeEngine['dibujarMapa'], configuration: object, map: number): HTMLCanvasElement {
  const board = document.createElement('canvas');
  const scale = drawingScale();
  draw(board, configuration, { mapa: map, dispositivo: 'desktop', ancho: PICTURE_WIDTH * scale, alto: PICTURE_HEIGHT * scale });
  return board;
}

/** Draws on a canvas of the size of the image what that framing shows of the board. */
export function drawPicture(canvas: HTMLCanvasElement, board: HTMLCanvasElement, framing: Framing): void {
  const context = canvas.getContext('2d');
  if (context === null) {
    throw new Error('The canvas cannot be drawn on.');
  }
  const { left, top, width, height } = placeOf(board, framing);
  context.fillStyle = SURROUND;
  context.fillRect(0, 0, PICTURE_WIDTH, PICTURE_HEIGHT);
  context.imageSmoothingQuality = 'high';
  context.drawImage(board, left, top, width, height);
}

/** The file of the image with that framing. */
export function pictureFile(board: HTMLCanvasElement, framing: Framing): Promise<Blob> {
  const picture = document.createElement('canvas');
  picture.width = PICTURE_WIDTH;
  picture.height = PICTURE_HEIGHT;
  drawPicture(picture, board, framing);
  return encodePicture(picture);
}

/** WebP, or JPEG where the browser cannot make it (Safari gives a PNG without an error), as good as fits in the limit. */
export async function encodePicture(canvas: HTMLCanvasElement): Promise<Blob> {
  let type = 'image/webp';
  for (const quality of QUALITIES) {
    let file = await toBlob(canvas, type, quality);
    if (file.type !== type && type === 'image/webp') {
      type = 'image/jpeg';
      file = await toBlob(canvas, type, quality);
    }
    if (file.type !== type) {
      throw new Error('The browser cannot make the image.');
    }
    if (file.size <= PICTURE_MAX_BYTES) {
      return file;
    }
  }
  throw new Error('The image is too large.');
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob(
    file => file === null ? reject(new Error('The browser cannot make the image.')) : resolve(file), type, quality));
}
