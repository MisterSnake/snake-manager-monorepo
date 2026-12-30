import { Signal, effect, inject, signal, untracked } from '@angular/core';
import { eDirection } from '../../../enums/eDirection';
import { eEnemyType } from '../../../enums/eEnemyType';
import { EngineLoaderService, GraphicsTools } from '../../../engine/engine-loader.service';
import { resolveGraphic } from '../../../engine/graphic-resolution';
import type { EstilosGraficos, LugarGrafica, TipoGrafica, VariablesMotor } from '../../../engine/snake-engine';
import { EnemyData } from '../../../models/EnemyData';
import { defaultGraphicSettings, drawableSettings } from '../../../models/defaultGraphic';
import { usesCellColor } from '../../../models/colorFormula';
import { BoardPiece } from '../../../models/sectionGraphics';
import { JsonObject } from '../../../utils';
import { DrawableGraphic, injectGraphicContents } from '../../graphic-slot/graphic-content';
import { injectGraphicStyles, injectGraphicVariables } from '../../graphic-view/graphic-variables';
import { SectionContext } from '../../section-parameters/section-context';
import { BoardState, Cell, eCell } from './board-state';

/** The side of a board's cell, in pixels. */
const CELL = 25;
/** The most pictures kept: those of every piece in every direction, some times over. */
const MANY = 200;
const DIRECTIONS = [eDirection.up, eDirection.down, eDirection.left, eDirection.right];

const PIECES: Readonly<Record<BoardPiece, { place: LugarGrafica; type: TipoGrafica }>> = {
  head: { place: 'snake.head', type: 'snake_head' },
  body: { place: 'snake.body', type: 'snake_body' },
  normal: { place: 'normal_enemy.entity', type: 'enemy' },
  erratic: { place: 'erratic_enemy.entity', type: 'enemy' }
};

/** The game's own graphic, with its settings if it has any. */
interface OwnGraphic {
  settings: JsonObject | null;
}

/** One picture to draw; `graphic` undefined: the game's own. */
interface Wanted {
  name: string;
  graphic: unknown;
  place: LugarGrafica;
  type: TipoGrafica;
  direction?: eDirection;
}

const wallPicture = (index: number) => `wall-${index}`;
const piecePicture = (piece: BoardPiece, direction: eDirection) => `${piece}-${direction}`;

/**
 * Still pictures of what the section's board shows, as CSS images by name: one per wall graphic, and one per direction of
 * each piece. Every cell that looks the same shares its picture, so a large board stays light. One that cannot be drawn
 * is left out. Call it while a component is created.
 */
export function injectBoardImages(): Signal<Readonly<Record<string, string>>> {
  const section = inject(SectionContext, { optional: true });
  const loader = inject(EngineLoaderService);
  const variables = injectGraphicVariables();
  const styles = injectGraphicStyles();
  const wanted = (): Wanted[] => {
    const graphics = section?.boardGraphics() ?? null;
    return graphics === null ? [] : [
      ...graphics.walls.graphics.map((graphic, i): Wanted => ({ name: wallPicture(i), graphic, place: 'walls.entity', type: 'wall' })),
      ...(Object.keys(PIECES) as BoardPiece[]).flatMap(piece => DIRECTIONS.map((direction): Wanted =>
        ({ name: piecePicture(piece, direction), graphic: graphics.pieces[piece], ...PIECES[piece], direction })))
    ];
  };
  const contents = {
    wall: injectGraphicContents(() => section?.boardGraphics()?.walls.graphics ?? [], () => 'graphic_wall'),
    head: injectGraphicContents(() => [section?.boardGraphics()?.pieces.head], () => 'graphic_snake_head'),
    body: injectGraphicContents(() => [section?.boardGraphics()?.pieces.body], () => 'graphic_snake_body'),
    enemies: injectGraphicContents(() => [section?.boardGraphics()?.pieces.normal, section?.boardGraphics()?.pieces.erratic], () => 'graphic_enemy')
  };
  const contentOf = ({ name, place, graphic }: Wanted): DrawableGraphic | OwnGraphic | null | undefined => {
    const settings = defaultGraphicSettings(graphic);
    if (graphic === undefined || settings !== null) {
      return { settings };
    }
    switch (place) {
      case 'snake.head': return contents.head()[0];
      case 'snake.body': return contents.body()[0];
      case 'normal_enemy.entity': return contents.enemies()[0];
      case 'erratic_enemy.entity': return contents.enemies()[1];
      default: return contents.wall()[Number(name.slice(wallPicture(0).length - 1))];
    }
  };
  const images = signal<Readonly<Record<string, string>>>({});
  /** The pictures drawn, by what they were drawn from: an edit of something else draws none again. */
  const drawn = new Map<string, string | null>();
  let runs = 0;

  effect(() => {
    const all = wanted().map(item => ({ item, content: contentOf(item) }));
    const known = variables();
    const estilos = styles();
    const run = ++runs;
    if (all.length === 0 || known === null) {
      images.set({});
      return;
    }
    untracked(() => void loader.loadGraphicsTools().then(tools => {
      if (run !== runs) {
        return;
      }
      const found: Record<string, string> = {};
      for (const { item, content } of tools === null ? [] : all) {
        if (tools === null || content === null || content === undefined) {
          continue;
        }
        const key = JSON.stringify([item.place, item.direction, content, known.values, estilos]);
        let image = drawn.get(key);
        if (image === undefined) {
          image = draw(tools, item, content, known.values ?? {}, estilos);
          if (drawn.size >= MANY) {
            drawn.clear();
          }
          drawn.set(key, image);
        }
        if (image !== null) {
          found[item.name] = image;
        }
      }
      images.set(found);
    }));
  });
  return images.asReadonly();
}

function draw(tools: GraphicsTools, { place, type, direction }: Wanted, content: DrawableGraphic | OwnGraphic, variables: Partial<VariablesMotor>,
  estilos: EstilosGraficos | null): string | null {
  const canvas = document.createElement('canvas');
  // the map's colour as it is: in the game each wall varies a little from it
  const still = { ...variables, map_color_variation: 0 };
  const options = { pxCelda: CELL, celdas: 1, autoReproducir: false, variables, ...(estilos !== null && { estilos }), ...(direction !== undefined && { direccion: direction }) };
  try {
    if ('body' in content) {
      const definition = resolveGraphic(content.body, content.inner, content.values, tools.resolverConfiguracion);
      const preview = tools.crearPreview(canvas, definition, { ...options, tipo: type, ...(usesCellColor(definition) && { variables: still }) });
      const usable = !preview.problemas.some(problem => problem.gravedad === 'error');
      const image = usable ? canvas.toDataURL() : null;
      preview.destruir();
      if (image !== null) {
        return `url("${image}")`;
      }
      // the game draws its own instead of a graphic it cannot use
    }
    const parametros = 'settings' in content ? drawableSettings(content.settings) : null;
    const preview = tools.crearPreviewPorDefecto(canvas, place, { ...options, variables: still, ...(parametros !== null && { parametros }) });
    const image = preview === null ? null : canvas.toDataURL();
    preview?.destruir();
    return image === null ? null : `url("${image}")`;
  } catch {
    return null;
  }
}

/** The direction from a cell to the next one, which may be on the other side of the board. */
function towards(from: Cell, to: Cell): eDirection {
  const [di, dj] = [to.i - from.i, to.j - from.j];
  if (di !== 0) {
    return (di > 0) === (Math.abs(di) === 1) ? eDirection.down : eDirection.up;
  }
  return (dj > 0) === (Math.abs(dj) === 1) ? eDirection.right : eDirection.left;
}

/**
 * The name of the picture on each cell; null: none. The walls, a snake that has a body (its head looks away from it, and
 * each piece to the one before) and the enemies given.
 */
export function boardPictures(board: BoardState, wallAt: (i: number, j: number) => number, snake: readonly Cell[], enemies: readonly EnemyData[]): (string | null)[][] {
  const pictures = board.display.map((row, i) => row.map((cell, j) => cell === eCell.Wall ? wallPicture(wallAt(i, j)) : null));
  const put = ({ i, j }: Cell, name: string) => {
    if (pictures[i]?.[j] !== undefined) {
      pictures[i][j] = name;
    }
  };
  if (snake.length > 1) {
    snake.forEach((cell, k) => put(cell, k === 0 ? piecePicture('head', towards(snake[1], cell)) : piecePicture('body', towards(cell, snake[k - 1]))));
  }
  enemies.forEach(enemy => put(enemy.coordinates, piecePicture(enemy.enemyType === eEnemyType.normal ? 'normal' : 'erratic', enemy.direction)));
  return pictures;
}
