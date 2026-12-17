import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { AuthService } from '../../services/auth.service';
import { HomeComponent } from './home.component';

describe('HomeComponent', () => {
  async function render(authenticated: boolean) {
    const login = vi.fn();
    await TestBed.configureTestingModule({
      imports: [HomeComponent, ...testImports],
      providers: [...testProviders, { provide: AuthService, useValue: { isAuthenticated$: of(authenticated), login } }],
      schemas: testSchemas
    })
    .compileComponents();
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    const links = () => Array.from(element.querySelectorAll('a'), a => a.getAttribute('href'));
    return { element, links, login };
  }

  it('only offers to sign in without a session', async () => {
    const { element, links, login } = await render(false);
    expect(links()).toEqual([]);
    const button = element.querySelector('button');
    expect(button?.textContent).toContain('Iniciar sesión con Google');
    button?.click();
    expect(login).toHaveBeenCalled();
  });

  it('shows the three options with a session', async () => {
    const { element, links } = await render(true);
    expect(links()).toEqual(['/play/?mode=random', '/play/', '/Adventures']);
    expect(element.querySelector('button')).toBeNull();
  });
});
