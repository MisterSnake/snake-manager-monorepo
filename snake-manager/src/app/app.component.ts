import { Component, ChangeDetectionStrategy, HostListener, inject } from '@angular/core';
import { GamePlayerComponent } from './components/game-player/game-player.component';
import { setTheme } from 'ngx-bootstrap/utils';
import { RouterOutlet } from '@angular/router';
import { GraphicGeneratorComponent } from './components/graphic-generator/graphic-generator.component';
import { GraphicGenerationService } from './services/graphic-generation.service';
import { NavBarComponent } from './components/nav-bar/nav-bar.component';
import { PageBackgroundComponent } from './components/page-background/page-background.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, NavBarComponent, GamePlayerComponent, GraphicGeneratorComponent, PageBackgroundComponent],
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent {
  title = 'snake-manager';
  readonly generator = inject(GraphicGenerationService).target;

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


