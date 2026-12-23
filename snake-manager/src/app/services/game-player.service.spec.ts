import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { EngineLoaderService } from '../engine/engine-loader.service';
import type { OpcionesJuego } from '../engine/snake-engine';
import { GamePlayerService } from './game-player.service';

describe('GamePlayerService', () => {
  const game = { destruir: vi.fn(), pausar: vi.fn() };
  const engine = { montarJuego: vi.fn(() => game) };
  const toastr = { error: vi.fn(), warning: vi.fn() };
  let apiVersion: string;
  let fullscreenElement: Element | null;
  let overlay: HTMLElement;
  let stage: HTMLElement;
  let player: GamePlayerService;

  beforeEach(() => {
    vi.clearAllMocks();
    fullscreenElement = null;
    apiVersion = '1.2.0';
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fullscreenElement });
    document.exitFullscreen = vi.fn(async () => { fullscreenElement = null; });
    overlay = document.createElement('div');
    overlay.hidden = true;
    overlay.requestFullscreen = vi.fn(async () => { fullscreenElement = overlay; });
    stage = document.createElement('div');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        { provide: EngineLoaderService, useValue: { load: async () => engine, get apiVersion() { return apiVersion; } } },
        { provide: ToastrService, useValue: toastr },
      ],
    });
    player = TestBed.inject(GamePlayerService);
    player.attach(overlay, stage);
  });

  afterEach(() => {
    delete (document as unknown as Record<string, unknown>)['fullscreenElement'];
  });

  it('asks for full screen in the same call and mounts the adventure', async () => {
    const playing = player.play(async () => ({ name: 'a' }));
    expect(overlay.requestFullscreen).toHaveBeenCalled();
    expect(overlay.hidden).toBe(false);
    await playing;
    expect(engine.montarJuego).toHaveBeenCalledWith(stage, { name: 'a' }, { alTerminar: expect.any(Function) });
    expect(player.state()).toBe('playing');
  });

  it('pauses when full screen is left and keeps the game', async () => {
    await player.play();
    fullscreenElement = null;
    player.onFullscreenChange();
    expect(game.pausar).toHaveBeenCalled();
    expect(player.state()).toBe('paused');
    player.resume();
    player.onFullscreenChange();
    expect(player.state()).toBe('playing');
    expect(game.destruir).not.toHaveBeenCalled();
  });

  it('destroys the game on navigation', async () => {
    await player.play();
    await TestBed.inject(Router).navigateByUrl('/Adventures');
    expect(game.destruir).toHaveBeenCalled();
    expect(player.state()).toBe('closed');
    expect(overlay.hidden).toBe(true);
    expect(document.exitFullscreen).toHaveBeenCalled();
  });

  it('does not mount a game closed while loading', async () => {
    const playing = player.play();
    player.close();
    await playing;
    expect(engine.montarJuego).not.toHaveBeenCalled();
  });

  it('closes with a notice when the adventure cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => { /* expected */ });
    await player.play(async () => { throw new Error('404'); });
    expect(toastr.error).toHaveBeenCalled();
    expect(player.state()).toBe('closed');
  });

  it('remembers where the game was started from', async () => {
    await player.play(async () => ({}), undefined, 'editor');
    expect(player.returnTo()).toBe('editor');
    player.close();

    await player.play(async () => ({}));
    expect(player.returnTo()).toBe('list');
  });

  describe('as another device (spec: Engine version for device tests)', () => {
    const mobile = { mapa: 1, singleMap: true, dispositivo: 'mobile' } as const;

    it('warns instead of starting on an engine older than 1.7', async () => {
      apiVersion = '1.6.0';
      await player.play(async () => ({}), mobile);

      expect(engine.montarJuego).not.toHaveBeenCalled();
      expect(toastr.warning).toHaveBeenCalledWith('The game engine cannot test a map as another device yet.', 'Game engine');
      expect(player.state()).toBe('closed');
    });

    it('still starts a test on this device on 1.6', async () => {
      apiVersion = '1.6.0';
      await player.play(async () => ({}), { mapa: 1, singleMap: true });

      expect(engine.montarJuego).toHaveBeenCalledOnce();
      expect(toastr.warning).not.toHaveBeenCalled();
    });

    it('gives the device to a 1.7 engine', async () => {
      apiVersion = '1.7.0';
      await player.play(async () => ({}), mobile);

      expect(engine.montarJuego).toHaveBeenCalledWith(stage, {}, expect.objectContaining({ dispositivo: 'mobile' }));
    });
  });

  it('closes by itself when a single-map game ends', async () => {
    await player.play(async () => ({}), { mapa: 2, singleMap: true });
    const [, , options] = engine.montarJuego.mock.lastCall as unknown as [unknown, unknown, OpcionesJuego];
    expect(options).toMatchObject({ mapa: 2, singleMap: true });

    options.alTerminar!({ victoria: true, puntaje: 1, nivel: 3 });

    expect(game.destruir).toHaveBeenCalled();
    expect(player.state()).toBe('closed');
  });

  it('warns instead of starting a single-map game on an engine older than 1.2', async () => {
    apiVersion = '1.1.0';

    await player.play(async () => ({}), { mapa: 2, singleMap: true });

    expect(engine.montarJuego).not.toHaveBeenCalled();
    expect(toastr.warning).toHaveBeenCalled();
    expect(player.state()).toBe('closed');
    expect(overlay.hidden).toBe(true);
  });

  describe('warnings of a map test (spec: Game warnings after a test)', () => {
    const warning = { campo: 'custom_maps[0].general.game_speed', mapa: 1, motivo: 'fuera_de_rango', valorOriginal: 60, valorUsado: 43 } as const;
    const warn = () => (engine.montarJuego.mock.lastCall as unknown as [unknown, unknown, OpcionesJuego])[2].alAviso;

    it('collects them and gives them when the player closes', async () => {
      apiVersion = '1.6.0';
      await player.play(async () => ({}), { mapa: 1, singleMap: true });

      warn()!(warning);
      expect(player.testWarnings()).toEqual([]);
      player.close();

      expect(player.testWarnings()).toEqual([warning]);
      player.dismissWarnings();
      expect(player.testWarnings()).toEqual([]);
    });

    it('gives none when the test had no warnings', async () => {
      apiVersion = '1.6.0';
      await player.play(async () => ({}), { mapa: 1, singleMap: true });
      player.close();

      expect(player.testWarnings()).toEqual([]);
    });

    it('does not ask an engine older than 1.6.0 for them', async () => {
      apiVersion = '1.5.0';
      await player.play(async () => ({}), { mapa: 1, singleMap: true });

      expect(warn()).toBeUndefined();
      player.close();
      expect(player.testWarnings()).toEqual([]);
    });

    it('does not ask for them when a whole adventure is played', async () => {
      apiVersion = '1.6.0';
      await player.play(async () => ({}));

      expect(warn()).toBeUndefined();
    });
  });

  it('offers to return once a loaded adventure is cleared, not when it is lost', async () => {
    await player.play(async () => ({}));
    const [, , options] = engine.montarJuego.mock.lastCall as unknown as [unknown, unknown, OpcionesJuego];

    options.alTerminar!({ victoria: false, puntaje: 1, nivel: 1 });
    expect(player.cleared()).toBe(false);

    options.alTerminar!({ victoria: true, puntaje: 1, nivel: 3 });
    expect(player.cleared()).toBe(true);
    expect(player.state()).not.toBe('closed'); // the final message stays on screen

    player.close();
    expect(player.cleared()).toBe(false);
  });
});
