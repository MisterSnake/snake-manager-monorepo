import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The "Snake vs. Blight" logo, used by the nav bar and the home page's title.
 * The nav bar loads a small copy of the artwork; the alt text is the site's name.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-brand-logo',
  template: `
    @if (size() === 'hero') {
      <img class="logo logo--hero" src="assets/title.webp" alt="Snake vs. Blight" width="1600" height="252" decoding="async">
    } @else {
      <img class="logo logo--nav" src="assets/title-small.webp" alt="Snake vs. Blight" width="440" height="69" decoding="async">
    }
  `,
  styleUrls: ['./brand-logo.component.css'],
})
export class BrandLogoComponent {
  readonly size = input<'nav' | 'hero'>('nav');
}
