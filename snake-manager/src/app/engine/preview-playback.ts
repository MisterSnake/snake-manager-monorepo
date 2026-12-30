import { DOCUMENT, Injectable, inject } from '@angular/core';
import type { GraphicsTools } from './engine-loader.service';
import type { ManejadorPreview, OpcionesPreview } from './snake-engine';

/** What every preview has, also those of the game's own graphics. */
type Playable = Pick<ManejadorPreview, 'reproducir' | 'pausar' | 'destruir'>;

interface LivePreview {
  readonly handle: Playable;
  /** Whether it moves while no game is open. */
  moving: boolean;
}

/** The class of `<html>` while the animations are stopped; `styles.css` stops those of the page with it. */
export const GAME_OPEN_CLASS = 'game-open';

/**
 * Stops the editor's animations while a game covers the page, so they do not compete with it for each frame. It knows
 * every preview because `EngineLoaderService.loadGraphicsTools()` gives the engine's functions wrapped here.
 */
@Injectable({ providedIn: 'root' })
export class PreviewPlayback {
  private readonly root = inject(DOCUMENT).documentElement;
  // engine objects stay out of signals: its animation must not drive change detection
  private readonly live = new Set<LivePreview>();
  private paused = false;

  pause(): void {
    if (this.paused) {
      return;
    }
    this.paused = true;
    this.root.classList.add(GAME_OPEN_CLASS);
    for (const { handle, moving } of this.live) {
      if (moving) {
        handle.pausar();
      }
    }
  }

  /** The previews that were moving, or were asked to meanwhile, go on from where they were. */
  resume(): void {
    if (!this.paused) {
      return;
    }
    this.paused = false;
    this.root.classList.remove(GAME_OPEN_CLASS);
    for (const { handle, moving } of this.live) {
      if (moving) {
        handle.reproducir();
      }
    }
  }

  /** The engine's graphics functions, with the previews they create registered here. */
  wrap(engine: GraphicsTools): GraphicsTools {
    return {
      resolverConfiguracion: engine.resolverConfiguracion,
      revisarGrafica: engine.revisarGrafica,
      variablesIniciales: engine.variablesIniciales,
      resolverColor: engine.resolverColor,
      crearPreview: (canvas, definition, options) => {
        const handle = engine.crearPreview(canvas, definition, this.initial(options));
        const preview = this.register(handle, options);
        return {
          get problemas() { return handle.problemas; }, // another list after each `actualizar`
          ...this.controls(preview),
          actualizar: (next, changes) => handle.actualizar(next, this.changes(preview, changes))
        };
      },
      crearPreviewPorDefecto: (canvas, place, options) => {
        const handle = engine.crearPreviewPorDefecto(canvas, place, this.initial(options));
        return handle && this.controls(this.register(handle, options));
      }
    };
  }

  private register(handle: Playable, options: Pick<OpcionesPreview, 'autoReproducir'> | undefined): LivePreview {
    const preview: LivePreview = { handle, moving: options?.autoReproducir !== false };
    this.live.add(preview);
    return preview;
  }

  /** While paused, a preview is drawn without moving. */
  private initial<T extends Pick<OpcionesPreview, 'autoReproducir'>>(options: T | undefined): T | undefined {
    return this.paused ? { ...options, autoReproducir: false } as T : options;
  }

  /** While paused, whether it must move is only remembered. */
  private changes(preview: LivePreview, options: OpcionesPreview | undefined): OpcionesPreview | undefined {
    if (!this.paused || options?.autoReproducir === undefined) {
      return options;
    }
    const { autoReproducir, ...others } = options;
    preview.moving = autoReproducir;
    return others;
  }

  private controls(preview: LivePreview): Playable {
    return {
      reproducir: () => {
        preview.moving = true;
        if (!this.paused) {
          preview.handle.reproducir();
        }
      },
      pausar: () => {
        preview.moving = false;
        preview.handle.pausar();
      },
      destruir: () => {
        this.live.delete(preview);
        preview.handle.destruir();
      }
    };
  }
}
