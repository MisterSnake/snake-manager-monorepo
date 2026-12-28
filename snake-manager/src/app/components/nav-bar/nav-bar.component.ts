import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { AsyncPipe, NgTemplateOutlet } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { LibraryNewsService } from '../../services/library-news.service';
import { BrandLogoComponent } from '../brand-logo/brand-logo.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AsyncPipe, NgTemplateOutlet, RouterLink, RouterLinkActive, BrandLogoComponent],
  selector: 'app-nav-bar',
  templateUrl: './nav-bar.component.html',
  styleUrls: ['./nav-bar.component.css']
})
export class NavBarComponent {
  auth = inject(AuthService);
  readonly news = inject(LibraryNewsService).news;
}
