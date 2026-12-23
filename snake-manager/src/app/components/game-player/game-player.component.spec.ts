import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { GamePlayerService, PlayerReturn, PlayerState } from '../../services/game-player.service';
import { GamePlayerComponent } from './game-player.component';

describe('GamePlayerComponent', () => {
  it('attaches its elements and offers to resume or leave when paused', () => {
    const state = signal<PlayerState>('closed');
    const cleared = signal(false);
    const returnTo = signal<PlayerReturn>('list');
    const player = { state, cleared, returnTo, attach: vi.fn(), resume: vi.fn(), close: vi.fn(), onFullscreenChange: vi.fn() };
    TestBed.configureTestingModule({ providers: [{ provide: GamePlayerService, useValue: player }] });
    const fixture = TestBed.createComponent(GamePlayerComponent);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    expect(player.attach).toHaveBeenCalled();
    expect(element.querySelector('button')).toBeNull();

    state.set('paused');
    fixture.detectChanges();
    const [resume, leave] = Array.from(element.querySelectorAll('button'));
    expect(leave.textContent?.trim()).toBe('Exit to list');
    resume.click();
    leave.click();
    expect(player.resume).toHaveBeenCalled();
    expect(player.close).toHaveBeenCalled();

    state.set('playing');
    cleared.set(true);
    fixture.detectChanges();
    const buttons = element.querySelectorAll('button');
    expect(buttons.length).toBe(1);
    expect(buttons[0].textContent?.trim()).toBe('Return to list');

    returnTo.set('editor');
    fixture.detectChanges();
    expect(element.querySelector('button')!.textContent?.trim()).toBe('Return to editor');
    cleared.set(false);
    state.set('paused');
    fixture.detectChanges();
    expect(element.querySelectorAll('button')[1].textContent?.trim()).toBe('Exit to editor');
  });
});
