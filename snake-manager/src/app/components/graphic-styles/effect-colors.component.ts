import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { VariablesMotor } from '../../engine/snake-engine';
import { ColorSource, PLACE_SOURCES } from '../../models/colorFormula';
import { MAX_STAR_COLORS, MIN_STAR_COLORS, isEditableColor } from '../../models/graphicStyles';
import { ColorValueComponent } from '../color-value/color-value.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { EntryList } from './entry-list';
import { RowButtonsComponent } from './row-buttons.component';

const NEW_COLOR = { red: 255, green: 255, blue: 255 };

/** The colours that the stars of an effect take in turn (`colors`), in order. There is always one left. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ColorValueComponent, RowButtonsComponent, TemplatedBadgeComponent],
  selector: 'app-effect-colors',
  template: `
    @for (row of rows(); track $index; let i = $index; let last = $last) {
      <div class="d-flex flex-wrap align-items-center gap-2 mb-2 pb-2 border-bottom entry-row" [attr.data-row]="i">
        @if (row.editable) {
          <app-color-value class="me-auto" [value]="row.entry" [sources]="sources()" [variables]="variables()" [key]="key() + '_' + i + '_color'" [label]="'Color ' + (i + 1)"
            [compact]="true" [revision]="revision()" (valueChange)="replace(i, $event)"></app-color-value>
        } @else {
          <app-templated-badge class="me-auto" [value]="row.entry"></app-templated-badge>
        }
        <app-row-buttons [key]="key() + '_' + i" [name]="'color ' + (i + 1)" [first]="i === 0" [last]="last" [removable]="entries().length > minimum"
          (moved)="move(i, $event)" (removed)="remove(i)"></app-row-buttons>
      </div>
    }
    <button type="button" class="btn btn-outline-primary btn-sm" id="{{key()}}_add" [disabled]="full()" (click)="add()">Add a color</button>`
})
export class EffectColorsComponent extends EntryList {
  readonly limit = MAX_STAR_COLORS;
  readonly minimum = MIN_STAR_COLORS;
  /** The colours of the map a colour can start from. */
  readonly sources = input<readonly ColorSource[]>(PLACE_SOURCES.graphics);
  /** The variables of the samples; null: the engine's own examples. */
  readonly variables = input<Partial<VariablesMotor> | null>(null);
  readonly rows = computed(() => this.entries().map(entry => ({ entry, editable: isEditableColor(entry) })));

  add(): void {
    this.append({ ...NEW_COLOR });
  }
}
