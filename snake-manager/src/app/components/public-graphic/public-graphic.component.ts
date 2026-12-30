import { ChangeDetectionStrategy, Component } from '@angular/core';
import { GraphicPreviewComponent } from '../graphic-preview/graphic-preview.component';
import { PublicGraphicContent } from './public-graphic-content';

/**
 * A small preview of a public graphic for a list, asked for and drawn only while its row can be seen. The editors of the
 * graphics' parameters use it (through `template-use-editor`), so it must not import them: see `public-graphic-view`.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GraphicPreviewComponent],
  selector: 'app-public-graphic',
  styles: ':host { display: block; min-height: 44px; }',
  template: `
    @if (failed()) {
      <span class="small text-body-secondary graphic-not-loaded">—</span>
    } @else if (content(); as graphic) {
      @if (visible()) {
        <app-graphic-preview [kind]="kind()" [body]="graphic.template" [inner]="graphic.inner_templates" [compact]="true"></app-graphic-preview>
      }
    }`
})
export class PublicGraphicComponent extends PublicGraphicContent {
  protected readonly onlyInView = true;
}
