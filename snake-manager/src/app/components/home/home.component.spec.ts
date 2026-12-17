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
    return { element, links, login, play, load };
  }

  it('only offers to sign in without a session', async () => {
    const { element, links, login, load } = await render(false);
    expect(links()).toEqual([]);
    expect(element.querySelector('app-published-list')).toBeNull();
    const button = element.querySelector('button');
    expect(button?.textContent).toContain('Iniciar sesión con Google');
    button?.click();
    expect(login).toHaveBeenCalled();
    expect(load).not.toHaveBeenCalled();
  });

  it('plays a random adventure, links to the editor and lists the published ones', async () => {
    const { element, links, play, load } = await render(true);
    expect(load).toHaveBeenCalled();
    expect(links()).toEqual(['/Adventures']);
    element.querySelector('button')?.click();
    expect(play).toHaveBeenCalledWith();
    expect(element.querySelector('app-published-list')).not.toBeNull();
  });
});
