import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { EngineLoaderService } from '../engine/engine-loader.service';
import { GamePlayerService } from './game-player.service';

describe('GamePlayerService', () => {
  const game = { destruir: vi.fn(), pausar: vi.fn() };
  const engine = { montarJuego: vi.fn(() => game) };
  const toastr = { error: vi.fn() };
  let fullscreenElement: Element | null;
  let overlay: HTMLElement;
  let stage: HTMLElement;
  let player: GamePlayerService;

  beforeEach(() => {
    vi.clearAllMocks();
    fullscreenElement = null;
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fullscreenElement });
    document.exitFullscreen = vi.fn(async () => { fullscreenElement = null; });
    overlay = document.createElement('div');
    overlay.hidden = true;
    overlay.requestFullscreen = vi.fn(async () => { fullscreenElement = overlay; });
    stage = document.createElement('div');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        { provide: EngineLoaderService, useValue: { load: async () => engine } },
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
    expect(engine.montarJuego).toHaveBeenCalledWith(stage, { name: 'a' });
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
});
