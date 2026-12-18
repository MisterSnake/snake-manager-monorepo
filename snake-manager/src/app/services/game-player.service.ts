import { Injectable, inject, signal } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { filter } from 'rxjs';
import type { ManejadorJuego } from '../engine/snake-engine';
import { EngineLoadError, EngineLoaderService } from '../engine/engine-loader.service';

export type PlayerState = 'closed' | 'loading' | 'playing' | 'paused';

/**
 * Plays one game at a time on top of the application, using the elements that
 * GamePlayerComponent attaches.
 */
@Injectable({ providedIn: 'root' })
export class GamePlayerService {
  private loader = inject(EngineLoaderService);
  private toastr = inject(ToastrService);

  private readonly current = signal<PlayerState>('closed');
  readonly state = this.current.asReadonly();

  private overlay: HTMLElement | null = null;
  private stage: HTMLElement | null = null;
  private game: ManejadorJuego | null = null;
  /** Changes on every play/close, to discard a load that is no longer wanted. */
  private session = 0;

  constructor() {
    // Leaving the page (also with the back button) ends the game: it owns the keyboard.
    inject(Router).events.pipe(filter(event => event instanceof NavigationStart)).subscribe(() => this.close());
  }

  attach(overlay: HTMLElement, stage: HTMLElement) {
    this.overlay = overlay;
    this.stage = stage;
  }

  /**
   * Call it straight from a click: the browser only grants full screen then.
   * Without `loadConfiguration` the adventure is random.
   */
  async play(loadConfiguration?: () => Promise<unknown>): Promise<void> {
    if (this.current() !== 'closed' || this.overlay === null || this.stage === null) {
      return;
    }
    const session = ++this.session;
    this.current.set('loading');
    this.overlay.hidden = false;
    const fullscreen = this.requestFullscreen(); // before any await
    this.blurFocusedElement(); // Enter must reach the game, not press the button again

    try {
      const [engine, configuration] = await Promise.all([this.loader.load(), loadConfiguration?.(), fullscreen]);
      if (session !== this.session) {
        return;
      }
      this.game = engine.montarJuego(this.stage, configuration);
      // Without full screen (refused, unsupported or left while loading) the exit button must show.
      this.current.set(document.fullscreenElement ? 'playing' : 'paused');
    } catch (error) {
      if (session !== this.session) {
        return;
      }
      if (!(error instanceof EngineLoadError)) { // the loader already warned
        console.error(error);
        this.toastr.error('The adventure could not be started.', 'Error');
      }
      this.close();
    }
  }

  /** Back to full screen; the game stays paused until the player continues. */
  resume() {
    this.blurFocusedElement();
    void this.requestFullscreen();
  }

  close() {
    if (this.current() === 'closed') {
      return;
    }
    this.session++;
    this.current.set('closed');
    this.game?.destruir();
    this.game = null;
    if (this.overlay !== null) {
      this.overlay.hidden = true;
    }
    this.exitFullscreen();
  }

  onFullscreenChange() {
    const fullscreen = !!document.fullscreenElement;
    switch (this.current()) {
      case 'closed':
        this.exitFullscreen(); // the game and the overlay are two levels of full screen
        break;
      case 'playing':
        if (!fullscreen) {
          this.game?.pausar();
          this.current.set('paused');
        }
        break;
      case 'paused':
        if (fullscreen) {
          this.current.set('playing');
        }
        break;
    }
  }

  private async requestFullscreen(): Promise<void> {
    try {
      await this.overlay?.requestFullscreen();
    } catch {
      // the game still plays inside the window
    }
  }

  private exitFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => { /* already left */ });
    }
  }

  private blurFocusedElement() {
    (document.activeElement as HTMLElement | null)?.blur();
  }
}
