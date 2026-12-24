import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { UserTemplate } from '../../models/userTemplate';
import { GraphicPreviewComponent } from '../graphic-preview/graphic-preview.component';
import { injectVisible } from '../graphic-preview/visible';

/** A user or generated graphic, small, for its row in a list: drawn only while the row can be seen. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GraphicPreviewComponent],
  selector: 'app-graphic-thumbnail',
  // as tall as the preview, so a row does not change its height while scrolling
  styles: ':host { display: block; min-height: 44px; }',
  template: `
    @if (visible()) {
      <app-graphic-preview [kind]="graphic().template_type" [body]="graphic().template" [inner]="graphic().inner_templates ?? []" [compact]="true"
        [label]="'Preview of ' + graphic().name"></app-graphic-preview>
    }`
})
export class GraphicThumbnailComponent {
  readonly graphic = input.required<Pick<UserTemplate, 'name' | 'template_type' | 'template' | 'inner_templates'>>();
  readonly visible = injectVisible();
}
