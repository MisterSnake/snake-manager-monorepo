import { TestBed } from '@angular/core/testing';
import type { GraphicsTools } from './engine-loader.service';
import { GAME_OPEN_CLASS, PreviewPlayback } from './preview-playback';
import type { OpcionesPreview, ProblemaGrafica } from './snake-engine';

/** An engine preview that only knows whether it moves. */
class FakePreview {
  moving: boolean;
  problemas: ProblemaGrafica[] = [];
  readonly updates: (OpcionesPreview | undefined)[] = [];
  readonly reproducir = vi.fn(() => { this.moving = true; });
  readonly pausar = vi.fn(() => { this.moving = false; });
  readonly destruir = vi.fn(() => { this.moving = false; });

  constructor(readonly options: OpcionesPreview | undefined) {
    this.moving = options?.autoReproducir !== false;
  }

  actualizar(definition: unknown, options?: OpcionesPreview): void {
    this.updates.push(options);
    this.problemas = [{ detalle: String(definition) } as ProblemaGrafica];
  }
}

describe('PreviewPlayback', () => {
  const canvas = document.createElement('canvas');
  let created: FakePreview[];
  let playback: PreviewPlayback;
  let tools: GraphicsTools;

  const add = (options?: OpcionesPreview) => {
    const handle = tools.crearPreview(canvas, {}, options);
    return { handle, preview: created.at(-1)! };
  };

  beforeEach(() => {
    created = [];
    const create = (options?: OpcionesPreview) => {
      const preview = new FakePreview(options);
      created.push(preview);
      return preview;
    };
    playback = TestBed.inject(PreviewPlayback);
    tools = playback.wrap({
      crearPreview: (_canvas, _definition, options) => create(options),
      crearPreviewPorDefecto: (_canvas, place, options) => place === 'walls.entity' ? create(options) : null,
      resolverConfiguracion: vi.fn(),
      revisarGrafica: vi.fn(),
      variablesIniciales: vi.fn()
    });
  });

  afterEach(() => playback.resume());

  it('stops the previews and lets them go on (spec: Closing the player)', () => {
    const { preview } = add({ pxCelda: 20 });
    tools.crearPreviewPorDefecto(canvas, 'walls.entity');
    expect(preview.options).toEqual({ pxCelda: 20 });

    playback.pause();
    expect(created.map(({ moving }) => moving)).toEqual([false, false]);

    playback.resume();
    expect(created.map(({ moving }) => moving)).toEqual([true, true]);
  });

  it('draws without moving what is created while paused (spec: Graphic shown during a game)', () => {
    playback.pause();
    const { preview } = add({ pxCelda: 20 });
    tools.crearPreviewPorDefecto(canvas, 'walls.entity');
    expect(preview.options).toEqual({ pxCelda: 20, autoReproducir: false });
    expect(created.map(({ moving }) => moving)).toEqual([false, false]);

    playback.resume();
    expect(created.map(({ moving }) => moving)).toEqual([true, true]);
  });

  it('keeps still what was not animated (spec: Still pictures)', () => {
    const before = add({ autoReproducir: false });
    const stopped = add();
    stopped.handle.pausar();
    playback.pause();
    const during = add({ autoReproducir: false });
    playback.resume();

    for (const { preview } of [before, stopped, during]) {
      expect(preview.moving).toBe(false);
      expect(preview.reproducir).not.toHaveBeenCalled();
    }
  });

  it('remembers what is asked while paused', () => {
    const still = add({ autoReproducir: false });
    const moving = add();
    playback.pause();

    still.handle.reproducir();
    moving.handle.pausar();
    expect(still.preview.moving).toBe(false);

    playback.resume();
    expect(still.preview.moving).toBe(true);
    expect(moving.preview.moving).toBe(false);
  });

  it('updates a paused preview, keeping whether it must move for later', () => {
    const { handle, preview } = add();
    handle.actualizar({}, { celdas: 3, autoReproducir: true });
    playback.pause();
    handle.actualizar({}, { celdas: 5 });
    handle.actualizar({}, { celdas: 7, autoReproducir: false });
    expect(preview.updates).toEqual([{ celdas: 3, autoReproducir: true }, { celdas: 5 }, { celdas: 7 }]);

    playback.resume();
    expect(preview.moving).toBe(false);
  });

  it('forgets a destroyed preview', () => {
    const { handle, preview } = add();
    playback.pause();
    handle.destruir();
    playback.resume();

    expect(preview.destruir).toHaveBeenCalledOnce();
    expect(preview.reproducir).not.toHaveBeenCalled();
  });

  it('gives null for a place that does not exist', () => {
    expect(tools.crearPreviewPorDefecto(canvas, 'item.entity')).toBeNull();
    playback.pause();
    expect(tools.crearPreviewPorDefecto(canvas, 'item.entity')).toBeNull();
  });

  it('gives the problems of the definition shown', () => {
    const { handle } = add();
    expect(handle.problemas).toEqual([]);
    handle.actualizar('next');
    expect(handle.problemas).toEqual([{ detalle: 'next' }]);
  });

  it('marks the document while paused, and pausing twice changes nothing', () => {
    const { preview } = add();
    playback.pause();
    playback.pause();
    expect(preview.pausar).toHaveBeenCalledOnce();
    expect(document.documentElement.classList.contains(GAME_OPEN_CLASS)).toBe(true);

    playback.resume();
    playback.resume();
    expect(preview.reproducir).toHaveBeenCalledOnce();
    expect(document.documentElement.classList.contains(GAME_OPEN_CLASS)).toBe(false);
  });
});
