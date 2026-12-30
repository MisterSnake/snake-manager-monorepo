import { ChangeDetectionStrategy, Component } from '@angular/core';
import { GraphicViewComponent } from '../graphic-view/graphic-view.component';
import { PublicGraphicContent } from './public-graphic-content';

/** A public graphic in its detail: its preview and its parameters, to try them. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GraphicViewComponent],
  selector: 'app-public-graphic-view',
  styles: ':host { display: block; min-height: 44px; }',
  template: `
    @if (failed()) {
      <span class="small text-body-secondary graphic-not-loaded">The preview could not be loaded.</span>
    } @else if (content(); as graphic) {
      <app-graphic-view [kind]="kind()" [body]="graphic.template" [inner]="graphic.inner_templates" [info]="graphic.parameter_info"></app-graphic-view>
    }`
})
export class PublicGraphicViewComponent extends PublicGraphicContent {
  protected readonly onlyInView = false;
}
