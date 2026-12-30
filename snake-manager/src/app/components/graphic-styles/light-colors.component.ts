import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { VariablesMotor } from '../../engine/snake-engine';
import { ColorSource, PLACE_SOURCES } from '../../models/colorFormula';
import { LIGHT_BLENDS, MAX_LIGHTS, NEW_LIGHT, isEditableLight, lightBlend, lightColor, withLightBlend, withLightColor } from '../../models/graphicStyles';
import { num } from '../../utils';
import { ColorValueComponent } from '../color-value/color-value.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { EntryList } from './entry-list';
import { RowButtonsComponent } from './row-buttons.component';

/** The lights a sphere fades through (`light_colors`), in order: a colour, how it is mixed and an intensity each. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ColorValueComponent, RowButtonsComponent, TemplatedBadgeComponent],
  selector: 'app-light-colors',
  template: `
    <p class="small text-body-secondary mb-2">Each light falls over the ones before it, so their order matters. The last one is at the brightest point.
      <strong>Only lightens</strong> never darkens a ball, not even a pale one such as an eye; <strong>Blends</strong> takes the ball toward the light's colour, darker or lighter.</p>
    @for (row of rows(); track $index; let i = $index; let last = $last) {
      <div class="d-flex flex-wrap align-items-center gap-2 mb-2 pb-2 border-bottom entry-row" [attr.data-row]="i">
        @if (row.editable) {
          <app-color-value [value]="row.color" [sources]="sources()" [variables]="variables()" [key]="key() + '_' + i + '_color'" [label]="'Colour of light ' + (i + 1)"
            [compact]="true" [revision]="revision()" (valueChange)="setColor(i, $event)"></app-color-value>
          <span class="d-flex flex-wrap align-items-center gap-2 flex-grow-1" style="flex-basis: 22rem">
          <select class="form-select w-auto flex-shrink-0" id="{{key()}}_{{i}}_blend" #blend [attr.aria-label]="'How light ' + (i + 1) + ' is mixed'" (change)="setBlend(i, blend.value)">
            @for (option of blends; track option.key) {
              <option [value]="option.key" [selected]="option.key === row.blend">{{option.label}}</option>
            }
          </select>
          <span class="d-flex align-items-center gap-2 flex-grow-1" style="flex-basis: 10rem">
          <input type="range" class="form-range" id="{{key()}}_{{i}}_intensity" #intensity min="0" max="100" [attr.aria-label]="'Intensity of light ' + (i + 1)"
            [value]="row.intensity" (input)="setIntensity(i, intensity.value)">
          <output class="small text-end" style="min-width: 3rem" for="{{key()}}_{{i}}_intensity">{{row.intensity}} %</output>
          </span>
          </span>
        } @else {
          <app-templated-badge class="me-auto" [value]="row.entry"></app-templated-badge>
        }
        <app-row-buttons [key]="key() + '_' + i" [name]="'light ' + (i + 1)" [first]="i === 0" [last]="last" (moved)="move(i, $event)" (removed)="remove(i)"></app-row-buttons>
      </div>
    } @empty {
      <p class="small mb-2 entries-empty">None: balls have the game's usual shading.</p>
    }
    <button type="button" class="btn btn-outline-primary btn-sm" id="{{key()}}_add" [disabled]="full()" (click)="add()">Add a light</button>`
})
export class LightColorsComponent extends EntryList {
  readonly limit = MAX_LIGHTS;
  readonly blends = LIGHT_BLENDS;
  /** The colours of the map a colour can start from. */
  readonly sources = input<readonly ColorSource[]>(PLACE_SOURCES.graphics);
  /** The variables of the samples; null: the engine's own examples. */
  readonly variables = input<Partial<VariablesMotor> | null>(null);
  readonly rows = computed(() => this.entries().map(entry => isEditableLight(entry)
    ? { editable: true as const, color: lightColor(entry), blend: lightBlend(entry), intensity: num(entry['intensity']) ?? 100 } : { editable: false as const, entry }));

  setColor(index: number, color: unknown): void {
    const entry = this.entries()[index];
    if (isEditableLight(entry)) {
      this.replace(index, withLightColor(entry, color));
    }
  }

  setBlend(index: number, blend: string): void {
    const entry = this.entries()[index];
    if (isEditableLight(entry)) {
      this.replace(index, withLightBlend(entry, blend));
    }
  }

  setIntensity(index: number, value: string): void {
    const entry = this.entries()[index];
    if (isEditableLight(entry)) {
      this.replace(index, { ...entry, intensity: Number(value) });
    }
  }

  add(): void {
    this.append({ ...NEW_LIGHT });
  }
}
