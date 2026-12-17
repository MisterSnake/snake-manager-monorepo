import { Injectable, inject } from '@angular/core';
import { AuthService as Auth0Service } from '@auth0/auth0-angular';

/**
 * Thin facade over the official Auth0 Angular SDK.
 * The SDK handles the login redirect callback, token caching and
 * navigating back to `appState.target` after login.
 */
@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private auth0 = inject(Auth0Service);

  isAuthenticated$ = this.auth0.isAuthenticated$;
  user$ = this.auth0.user$;

  login(redirectPath = '/') {
    this.auth0.loginWithRedirect({
      appState: { target: redirectPath },
      // Go straight to Google; the username/password login is not offered.
      authorizationParams: { connection: 'google-oauth2' }
    });
  }

  /** Forgets the local session without leaving the app. */
  clearSession() {
    this.auth0.logout({ openUrl: false }).subscribe();
  }

  logout() {
    this.auth0.logout({ logoutParams: { returnTo: window.location.origin } });
  }
}
