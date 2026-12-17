import { Component, ChangeDetectionStrategy, HostListener } from '@angular/core';
import { GamePlayerComponent } from './components/game-player/game-player.component';
import { setTheme } from 'ngx-bootstrap/utils';
import { RouterOutlet } from '@angular/router';
import { NavBarComponent } from './components/nav-bar/nav-bar.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, NavBarComponent, GamePlayerComponent],
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent {
  title = 'snake-manager';

  constructor(){
    setTheme('bs5');
  }

  // A page restored from the back/forward cache keeps the old session in memory
  // even if it was closed meanwhile, so load it again.
  @HostListener('window:pageshow', ['$event'])
  onPageShow(event: PageTransitionEvent) {
    if (event.persisted) {
      window.location.reload();
    }
  }
}


