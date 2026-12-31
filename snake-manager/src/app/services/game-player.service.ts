import { Injectable, inject, signal } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { filter } from 'rxjs';
import type { AvisoValor, ManejadorJuego, OpcionesJuego } from '../engine/snake-engine';
import { EngineLoadError, EngineLoaderService } from '../engine/engine-loader.service';
import { PreviewPlayback } from '../engine/preview-playback';
import { apiMessage } from './public-template.service';

export type PlayerState = 'closed' | 'loading' | 'playing' | 'paused';

/** Where the player's buttons say they take the author back to. */
export type PlayerReturn = 'list' | 'editor';

/** First engine minor version (of the supported major) with single-map games. */
const SINGLE_MAP_MINOR = 2;

/** First engine minor version (of the supported major) that reports warnings about numeric values (`alAviso`). */
const WARNINGS_MINOR = 6;

/** First engine minor version (of the supported major) that reads the configuration as a chosen device (`dispositivo`). */
const DEVICE_MINOR = 7;

/** First engine minor version (of the supported major) whose messages offer to leave the game (`alSalir`). */
const LEAVE_MINOR = 12;

/**
 * Plays one game at a time on top of the application, using the elements that
 * GamePlayerComponent attaches.
 */
@Injectable({ providedIn: 'root' })
export class GamePlayerService {
  private loader = inject(EngineLoaderService);
  private toastr = inject(ToastrService);
  private playback = inject(PreviewPlayback);

  private readonly current = signal<PlayerState>('closed');
  readonly state = this.current.asReadonly();

  private readonly adventureCleared = signal(false);
  /**
   * True once the loaded adventure on screen has been completed; the player then offers to go back. Only with an engine
   * whose messages do not offer to leave: it does not tell when the game restarts, so the offer would stay over the new game.
   */
  readonly cleared = this.adventureCleared.asReadonly();

  private readonly messagesOfferLeave = signal(false);
  /** True when the messages of the game on screen offer to leave it: the player then has no button for it. */
  readonly leavesFromGame = this.messagesOfferLeave.asReadonly();

  private readonly destination = signal<PlayerReturn>('list');
  readonly returnTo = this.destination.asReadonly();

  private collected: AvisoValor[] = [];
  private testing = false;
  private readonly ended = signal<AvisoValor[]>([]);
  /** The warnings the engine gave during the map test that has just closed; empty when there were none or once dismissed. */
  readonly testWarnings = this.ended.asReadonly();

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
   * Without `loadConfiguration` the adventure is random. With `options.singleMap` the player closes by itself once
   * the game ends. `returnTo` only names the page the game was started from, on the player's buttons.
   */
  async play(loadConfiguration?: () => Promise<unknown>, options?: OpcionesJuego, returnTo: PlayerReturn = 'list'): Promise<void> {
    if (this.current() !== 'closed' || this.overlay === null || this.stage === null) {
      return;
    }
    const session = ++this.session;
    this.collected = [];
    this.testing = options?.singleMap === true;
    this.ended.set([]);
    this.destination.set(returnTo);
    this.current.set('loading');
    this.overlay.hidden = false;
    const fullscreen = this.requestFullscreen(); // before any await
    this.blurFocusedElement(); // Enter must reach the game, not press the button again
    this.playback.pause(); // the page underneath must not compete with the game, nor with its loading

    try {
      const [engine, configuration] = await Promise.all([this.loader.load(), loadConfiguration?.(), fullscreen]);
      if (session !== this.session) {
        return;
      }
      if (options?.singleMap && !this.supportsSingleMap()) {
        // an older engine ignores the option and would carry on into the next maps
        this.toastr.warning('The game engine does not support map tests yet.', 'Game engine');
        this.close();
        return;
      }
      if (options?.dispositivo !== undefined && !this.supportsDevice()) {
        // an older engine ignores the option and would test as this device
        this.toastr.warning('The game engine cannot test a map as another device yet.', 'Game engine');
        this.close();
        return;
      }
      this.messagesOfferLeave.set(this.supportsLeaving());
      const leaving: OpcionesJuego = this.leavesFromGame() ? { alSalir: () => this.close() } : {};
      if (options?.singleMap) {
        this.game = engine.montarJuego(this.stage, configuration, {
          ...options, ...leaving, alTerminar: () => this.close(),
          ...(this.supportsWarnings() ? { alAviso: (warning: AvisoValor) => { this.collected = [...this.collected, warning]; } } : {})
        });
      } else if (loadConfiguration !== undefined) {
        this.game = engine.montarJuego(this.stage, configuration,
          { ...options, ...leaving, alTerminar: ({ victoria }) => { if (victoria && !this.leavesFromGame()) { this.adventureCleared.set(true); } } });
      } else {
        this.game = engine.montarJuego(this.stage, configuration, leaving);
      }
      // Without full screen (refused, unsupported or left while loading) the exit button must show.
      this.current.set(document.fullscreenElement ? 'playing' : 'paused');
    } catch (error) {
      if (session !== this.session) {
        return;
      }
      if (!(error instanceof EngineLoadError)) { // the loader already warned
        console.error(error);
        // the API says why it cannot give the configuration (a removed public template, for example)
        this.toastr.error(apiMessage(error) ?? 'The adventure could not be started.', 'Error');
      }
      this.close();
    }
  }

  private supportsSingleMap(): boolean {
    return Number(this.loader.apiVersion?.split('.')[1]) >= SINGLE_MAP_MINOR;
  }

  private supportsWarnings(): boolean {
    return Number(this.loader.apiVersion?.split('.')[1]) >= WARNINGS_MINOR;
  }

  private supportsDevice(): boolean {
    return Number(this.loader.apiVersion?.split('.')[1]) >= DEVICE_MINOR;
  }

  private supportsLeaving(): boolean {
    return Number(this.loader.apiVersion?.split('.')[1]) >= LEAVE_MINOR;
  }

  /** The author has seen the warnings of the last map test. */
  dismissWarnings(): void {
    this.ended.set([]);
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
    if (this.testing && this.collected.length > 0) {
      this.ended.set(this.collected);
    }
    this.collected = [];
    this.testing = false;
    this.current.set('closed');
    this.adventureCleared.set(false);
    this.game?.destruir();
    this.game = null;
    if (this.overlay !== null) {
      this.overlay.hidden = true;
    }
    this.exitFullscreen();
    this.playback.resume();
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
