import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { EngineLoaderService } from '../../engine/engine-loader.service';
import { AuthService } from '../../services/auth.service';
import { GamePlayerService } from '../../services/game-player.service';
import { HomeComponent } from './home.component';

describe('HomeComponent', () => {
  async function render(authenticated: boolean) {
    const login = vi.fn();
    const play = vi.fn();
    const load = vi.fn(async () => ({}));
    await TestBed.configureTestingModule({
      imports: [HomeComponent, ...testImports],
      providers: [
        ...testProviders,
        { provide: AuthService, useValue: { isAuthenticated$: of(authenticated), login } },
        { provide: GamePlayerService, useValue: { play } },
        { provide: EngineLoaderService, useValue: { load } },
      ],
      schemas: testSchemas
    })
    .compileComponents();
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    const links = () => Array.from(element.querySelectorAll('a'), a => a.getAttribute('href'));
    const cards = () => Array.from(element.querySelectorAll('.feature-card'));
    return { element, links, cards, login, play, load };
  }

  it('only offers to sign in without a session', async () => {
    const { element, links, cards, login, load } = await render(false);
    expect(element.querySelector('h1 img')?.getAttribute('alt')).toBe('Snake vs. Blight');
    expect(element.textContent).toContain('Play Snake adventures, or design your own maps in the editor.');
    expect(links()).toEqual([]);
    expect(cards()).toEqual([]);
    expect(element.querySelector('app-published-list')).toBeNull();
    const buttons = element.querySelectorAll('button');
    expect(buttons.length).toBe(1);
    expect(buttons[0].textContent).toContain('Sign in with Google');
    buttons[0].click();
    expect(login).toHaveBeenCalled();
    expect(load).not.toHaveBeenCalled();
  });

  it('plays a random adventure, links to the editor and lists the published ones', async () => {
    const { element, links, cards, play, load } = await render(true);
    expect(load).toHaveBeenCalled();
    expect(cards().map(c => c.querySelector('h2')?.textContent?.trim())).toEqual(['Play Random Adventure', 'Go to Editor']);
    expect(links()).toEqual(['/Adventures']);
    expect(element.querySelector('a[href="/Adventures"]')?.textContent).toContain('OPEN EDITOR');
    expect(element.textContent).toContain('Rotate your device to landscape to play.');
    const playButton = cards()[0].querySelector<HTMLButtonElement>('button.play-button');
    expect(playButton?.textContent).toContain('PLAY');
    playButton?.click();
    expect(play).toHaveBeenCalledWith();
    expect(element.querySelector('app-published-list')).not.toBeNull();
  });
});
