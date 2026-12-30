import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { graphicControls } from '../../models/graphicTemplate';
import { GraphicParameter } from '../../models/templateLibrary';
import { GraphicParametersComponent } from '../graphic-parameters/graphic-parameters.component';
import { GraphicPreviewComponent } from '../graphic-preview/graphic-preview.component';
import { injectGraphicVariables } from './graphic-variables';

/**
 * What the editor shows of a graphic template's content: its preview and its parameters, which can be tried without
 * changing it. Inside an adventure, the preview has the values of the map and device being edited.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GraphicParametersComponent, GraphicPreviewComponent],
  selector: 'app-graphic-view',
  template: `
    <div class="d-flex gap-4 flex-wrap mt-2 graphic-view">
      <div>
        @if (variables(); as known) {
          <app-graphic-preview [kind]="kind()" [body]="body()" [inner]="inner()" [values]="values()" [variables]="known.values"
            [key]="key() + '_preview'"></app-graphic-preview>
        }
      </div>
      @if (controls().length > 0) {
        <div class="graphic-view-parameters" style="min-width: 0">
          <h6 class="small mb-1">Parameters</h6>
          <app-graphic-parameters [controls]="controls()" [values]="values()" [key]="key() + '_parameter'"
            (valuesChange)="values.set($event)"></app-graphic-parameters>
          <p class="small text-body-secondary mb-0">Try other values: the template keeps its own.</p>
        </div>
      }
    </div>`
})
export class GraphicViewComponent {
  readonly kind = input.required<string>();
  readonly body = input.required<unknown>();
  readonly inner = input<readonly unknown[]>([]);
  /** How to show its parameters. */
  readonly info = input<readonly GraphicParameter[]>([]);
  readonly key = input('graphic');

  readonly controls = computed(() => graphicControls(this.body(), this.info(), this.kind()));
  /** The values being tried; another graphic starts from its defaults. */
  readonly values = linkedSignal<unknown, Record<string, unknown>>({ source: () => this.body(), computation: () => ({}) });

  /** The variables of the map being edited. */
  readonly variables = injectGraphicVariables();
}
