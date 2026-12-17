import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { catchError, filter, take, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { GamePlayerService } from './game-player.service';

/** Auth0 error codes that mean there are no usable tokens left. */
const NO_SESSION = ['login_required', 'consent_required', 'missing_refresh_token', 'invalid_grant'];

/**
 * The SDK can still report a session whose tokens are gone (closed in another page).
 * When the API or the token request says so, drop it and go back to the start page.
 * It does not redirect to the login by itself, to avoid loops.
 */
export const sessionExpiredInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const toastr = inject(ToastrService);
  const player = inject(GamePlayerService);

  return next(req).pipe(
    catchError((error: unknown) => {
      const { status, error: code } = error as Partial<HttpErrorResponse>;
      if (req.url.startsWith(environment.baseUrl) && (status === 401 || NO_SESSION.includes(code))) {
        // Only for a user the app still shows as signed in.
        auth.isAuthenticated$.pipe(take(1), filter(Boolean)).subscribe(() => {
          auth.clearSession();
          player.close();
          void router.navigate(['/Home']);
          toastr.warning('Vuelve a iniciar sesión.', 'Tu sesión expiró');
        });
      }
      return throwError(() => error);
    }),
  );
};
