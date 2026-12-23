import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { GraphicPreviewComponent } from '../graphic-preview/graphic-preview.component';
import { injectGraphicVariables } from '../graphic-view/graphic-variables';
import { injectGraphicContent } from './graphic-content';

/** The preview of a graphic's value: a template use with its parameters, or a definition. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GraphicPreviewComponent],
  selector: 'app-graphic-value',
  template: `
    @if (content(); as graphic) {
      @if (variables(); as known) {
        <app-graphic-preview [kind]="kind()" [body]="graphic.body" [inner]="graphic.inner" [values]="graphic.values" [variables]="known.values"
          [compact]="compact()" [size]="size()" [label]="label()" [key]="key()"></app-graphic-preview>
      }
    } @else if (content() === null) {
      <span class="small text-body-secondary graphic-unknown" title="It cannot be shown here.">{{compact() ? '—' : 'This graphic cannot be shown here. It is saved unchanged.'}}</span>
    }`
})
export class GraphicValueComponent {
  readonly kind = input.required<string>();
  readonly value = input.required<unknown>();
  readonly label = input('Preview of the graphic');
  /** Small and alone, for a row. */
  readonly compact = input(true);
  /** The side of a small one, in pixels. */
  readonly size = input(40);
  readonly key = input('graphic');
  readonly content = injectGraphicContent(() => this.value(), () => this.kind());
  readonly variables = injectGraphicVariables();
}
