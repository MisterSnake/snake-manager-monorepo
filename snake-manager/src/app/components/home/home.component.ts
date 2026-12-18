import { Component, ChangeDetectionStrategy, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { AuthService } from '../../services/auth.service';
import { GamePlayerService } from '../../services/game-player.service';
import { BrandLogoComponent } from '../brand-logo/brand-logo.component';
import { PublishedListComponent } from '../published-list/published-list.component';
import { SbSpritesComponent } from '../sb-sprites/sb-sprites.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PublishedListComponent, BrandLogoComponent, SbSpritesComponent],
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent {
  auth = inject(AuthService);
  player = inject(GamePlayerService);
  /** `undefined` while Auth0 is still checking the session. */
  isAuthenticated = toSignal(this.auth.isAuthenticated$);

  constructor() {
    const engine = inject(EngineLoaderService);
    // Have the engine ready before the first click; the loader warns if it fails.
    effect(() => {
      if (this.isAuthenticated()) {
        engine.load().catch(() => { /* retried on play */ });
      }
    });
  }
}
