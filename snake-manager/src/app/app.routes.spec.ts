import { authGuardFn } from '@auth0/auth0-angular';
import { routes } from './app.routes';

describe('routes', () => {
  it('offers the My Templates pages to signed-in users only', () => {
    const templateRoutes = routes.filter(route => route.path?.startsWith('templates/'));
    expect(templateRoutes.map(route => route.path)).toEqual(['templates/mine', 'templates/mine/new', 'templates/mine/:id']);
    expect(templateRoutes.every(route => route.canActivate?.includes(authGuardFn))).toBe(true);
    expect(templateRoutes.slice(1).every(route => route.canDeactivate?.length === 1)).toBe(true);
  });
});
