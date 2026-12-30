import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { VariablesMotor } from '../../engine/snake-engine';
import { ColorSource, PLACE_SOURCES } from '../../models/colorFormula';
import { MAX_TINTS, isEditableTint } from '../../models/graphicStyles';
import { JsonObject, asRecord, num } from '../../utils';
import { ColorValueComponent } from '../color-value/color-value.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { EntryList } from './entry-list';
import { RowButtonsComponent } from './row-buttons.component';

const SIDES = [{ value: 'left', label: 'Left' }, { value: 'up', label: 'Top' }, { value: 'right', label: 'Right' }, { value: 'down', label: 'Bottom' }] as const;

/** The tints of the sides of a beveled block (`bevel_composition`), in order: each lightens, darkens or colours one side. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ColorValueComponent, RowButtonsComponent, TemplatedBadgeComponent],
  selector: 'app-bevel-composition',
  template: `
    <p class="small text-body-secondary mb-2">The tints of one side apply in order. A side without any has the colour of the block.</p>
    @for (row of rows(); track $index; let i = $index; let last = $last) {
      <div class="d-flex flex-wrap align-items-center gap-2 mb-2 pb-2 border-bottom entry-row" [attr.data-row]="i">
        @if (row.editable) {
          <span class="d-flex flex-wrap gap-2 tint-choice">
          <select class="form-select form-select-sm" id="{{key()}}_{{i}}_side" #side [attr.aria-label]="'Side of tint ' + (i + 1)" (change)="setSide(i, side.value)">
            @for (option of sides; track option.value) {
              <option [value]="option.value" [selected]="option.value === row.side">{{option.label}}</option>
            }
          </select>
          <select class="form-select form-select-sm" id="{{key()}}_{{i}}_kind" #kind [attr.aria-label]="'What tint ' + (i + 1) + ' does'" (change)="setMixed(i, kind.value === 'mix')">
            <option value="lighten" [selected]="!row.mixed">Lighten or darken</option>
            <option value="mix" [selected]="row.mixed">Mix with a colour</option>
          </select>
          </span>
          @if (row.mixed) {
            <app-color-value [value]="row.color" [sources]="sources()" [variables]="variables()" [key]="key() + '_' + i + '_color'" [label]="'Colour of tint ' + (i + 1)"
              [compact]="true" [revision]="revision()" (valueChange)="change(i, { color: $event })"></app-color-value>
          }
          <span class="d-flex align-items-center gap-2 flex-grow-1" style="flex-basis: 14rem">
            @if (row.mixed) {
              <input type="range" class="form-range" id="{{key()}}_{{i}}_intensity" #intensity min="0" max="100" [attr.aria-label]="'Intensity of tint ' + (i + 1)"
                [value]="row.amount" (input)="change(i, { intensity: +intensity.value })">
              <output class="small text-end" style="min-width: 3rem" for="{{key()}}_{{i}}_intensity">{{row.amount}} %</output>
            } @else {
              <input type="range" class="form-range" id="{{key()}}_{{i}}_lighten" #lighten min="-255" max="255" [attr.aria-label]="'Amount of tint ' + (i + 1)"
                [value]="row.amount" (input)="change(i, { lighten: +lighten.value })">
              <output class="small text-end" style="min-width: 3rem" for="{{key()}}_{{i}}_lighten">{{row.amount > 0 ? '+' : ''}}{{row.amount}}</output>
            }
          </span>
        } @else {
          <app-templated-badge class="me-auto" [value]="row.entry"></app-templated-badge>
        }
        <app-row-buttons [key]="key() + '_' + i" [name]="'tint ' + (i + 1)" [first]="i === 0" [last]="last" (moved)="move(i, $event)" (removed)="remove(i)"></app-row-buttons>
      </div>
    } @empty {
      <p class="small mb-2 entries-empty">None: the sides have the game's usual tints.</p>
    }
    <button type="button" class="btn btn-outline-primary btn-sm" id="{{key()}}_add" [disabled]="full()" (click)="add()">Add a tint</button>`,
  styles: '.tint-choice { flex: 0 1 20rem; } .tint-choice > * { flex: 1 1 7rem; } .tint-choice > :last-child { flex-basis: 11.5rem; }'
})
export class BevelCompositionComponent extends EntryList {
  readonly limit = MAX_TINTS;
  /** The colours of the map a colour can start from. */
  readonly sources = input<readonly ColorSource[]>(PLACE_SOURCES.graphics);
  /** The variables of the samples; null: the engine's own examples. */
  readonly variables = input<Partial<VariablesMotor> | null>(null);
  readonly sides = SIDES;
  readonly rows = computed(() => this.entries().map(entry => {
    if (!isEditableTint(entry)) {
      return { editable: false as const, entry };
    }
    const mixed = entry['color'] !== undefined;
    return {
      editable: true as const, side: entry['direction'], mixed, color: entry['color'],
      amount: mixed ? num(entry['intensity']) ?? 100 : num(entry['lighten']) ?? 0
    };
  }));

  change(index: number, changes: JsonObject): void {
    this.replace(index, { ...asRecord(this.entries()[index]), ...changes });
  }

  setSide(index: number, direction: string): void {
    this.change(index, { direction });
  }

  setMixed(index: number, mixed: boolean): void {
    const { direction } = asRecord(this.entries()[index]);
    this.replace(index, mixed ? { direction, color: { red: 255, green: 255, blue: 255 }, intensity: 30 } : { direction, lighten: 20 });
  }

  add(): void {
    this.append({ direction: 'up', lighten: 20 });
  }
}
