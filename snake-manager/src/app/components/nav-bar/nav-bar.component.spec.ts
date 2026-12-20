import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { AuthService } from '../../services/auth.service';
import { NavBarComponent } from './nav-bar.component';

describe('NavBarComponent', () => {
  async function render(authenticated: boolean, user: { name?: string; picture?: string } | null) {
    const login = vi.fn();
    const logout = vi.fn();
    await TestBed.configureTestingModule({
      imports: [NavBarComponent, ...testImports],
      providers: [
        ...testProviders,
        { provide: AuthService, useValue: { isAuthenticated$: of(authenticated), user$: of(user), login, logout } },
      ],
      schemas: testSchemas
    })
    .compileComponents();
    const fixture = TestBed.createComponent(NavBarComponent);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    const button = (text: string) =>
      Array.from(element.querySelectorAll('button')).find(b => b.textContent?.includes(text)) ?? null;
    return { element, button, login, logout };
  }

  it('shows the user with their picture and a log out button', async () => {
    const { element, button, logout } = await render(true, { name: 'Ada', picture: 'https://example.com/a.png' });
    const avatar = element.querySelector<HTMLImageElement>('.user-chip img');
    expect(avatar?.getAttribute('src')).toBe('https://example.com/a.png');
    expect(avatar?.getAttribute('referrerpolicy')).toBe('no-referrer');
    expect(element.querySelector('.user-chip')?.textContent).toContain('Ada');
    expect(button('Sign in with Google')).toBeNull();
    button('Log out')?.click();
    expect(logout).toHaveBeenCalled();
  });

  it('shows a user icon when the profile has no picture', async () => {
    const { element } = await render(true, { name: 'Ada' });
    expect(element.querySelector('.user-chip img')).toBeNull();
    expect(element.querySelector('.user-chip .fa-user')).not.toBeNull();
    expect(element.querySelector('.user-chip')?.textContent).toContain('Ada');
  });

  it('offers to sign in without a session and shows no user chip', async () => {
    const { element, button, login } = await render(false, null);
    expect(element.querySelector('.user-chip')).toBeNull();
    expect(button('Log out')).toBeNull();
    button('Sign in with Google')?.click();
    expect(login).toHaveBeenCalled();
  });

  it('offers My Templates only to signed-in users', async () => {
    const signedIn = await render(true, { name: 'Ada' });
    expect(signedIn.element.querySelector('a.my-templates-link')?.getAttribute('href')).toBe('/templates/mine');
    TestBed.resetTestingModule();
    const signedOut = await render(false, null);
    expect(signedOut.element.querySelector('a.my-templates-link')).toBeNull();
  });

  it('links the brand to the home page', async () => {
    const { element } = await render(false, null);
    expect(element.querySelector('a.navbar-brand')?.getAttribute('href')).toBe('/Home');
  });
});
