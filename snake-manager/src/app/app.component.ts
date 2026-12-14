import { Component, ChangeDetectionStrategy } from '@angular/core';
import { setTheme } from 'ngx-bootstrap/utils';
import { RouterOutlet } from '@angular/router';
import { NavBarComponent } from './components/nav-bar/nav-bar.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, NavBarComponent],
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent {
  title = 'snake-manager';

  constructor(){
    setTheme('bs5');
  }
}


