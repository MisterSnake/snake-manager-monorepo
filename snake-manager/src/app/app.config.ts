import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { authHttpInterceptorFn, provideAuth0 } from '@auth0/auth0-angular';
import { provideToastr } from 'ngx-toastr';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { sessionExpiredInterceptor } from './services/session-expired.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes),
    provideToastr(),
    provideHttpClient(withInterceptors([sessionExpiredInterceptor, authHttpInterceptorFn])),
    provideAuth0({
      domain: environment.oauth_domain,
      clientId: environment.oauth_client_id,
      // Same cache and refresh tokens as the game in /play/, so both share one session.
      cacheLocation: 'localstorage',
      useRefreshTokens: true,
      authorizationParams: {
        redirect_uri: window.location.origin,
        audience: environment.oauth_audience
      },
      httpInterceptor: {
        // Attach the token to API calls when logged in; anonymous calls still go through
        allowedList: [{ uri: environment.baseUrl + '/*', allowAnonymous: true }]
      }
    }),
  ]
};
