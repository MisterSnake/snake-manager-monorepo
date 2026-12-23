import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import type { VariablesMotor } from '../../engine/snake-engine';
import { graphicControls } from '../../models/graphicTemplate';
import { GraphicParameter } from '../../models/templateLibrary';
import { AdventureContext } from '../../variables/adventure-context';
import { GraphicParametersComponent } from '../graphic-parameters/graphic-parameters.component';
import { GraphicPreviewComponent } from '../graphic-preview/graphic-preview.component';
import { SectionContext } from '../section-parameters/section-context';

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
        <div class="graphic-view-parameters">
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

  readonly controls = computed(() => graphicControls(this.body(), this.info()));
  /** The values being tried; another graphic starts from its defaults. */
  readonly values = linkedSignal<unknown, Record<string, unknown>>({ source: () => this.body(), computation: () => ({}) });

  /** The variables of the map being edited (`values` null: samples); null until they are known. */
  readonly variables = signal<{ values: Partial<VariablesMotor> | null } | null>(null);

  constructor() {
    const adventure = inject(AdventureContext, { optional: true });
    const section = inject(SectionContext, { optional: true });
    if (adventure === null) {
      this.variables.set({ values: null });
      return;
    }
    let runs = 0;
    effect(() => {
      // calculated again after each load and save
      adventure.expanded();
      const { mapIndex, device } = section?.place() ?? { mapIndex: null, device: 'general' as const };
      const run = ++runs;
      untracked(() => void adventure.graphicVariables(mapIndex, device).then(values => {
        if (run === runs) {
          this.variables.set({ values });
        }
      }));
    });
  }
}
