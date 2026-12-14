import { Component, ChangeDetectionStrategy } from '@angular/core';
import { AuthService} from '../../services/auth.service'
import { AsyncPipe } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AsyncPipe, RouterLink],
  selector: 'app-nav-bar',
  templateUrl: './nav-bar.component.html',
  styleUrls: ['./nav-bar.component.css']
})
export class NavBarComponent {

  constructor(public auth: AuthService) { }


}
