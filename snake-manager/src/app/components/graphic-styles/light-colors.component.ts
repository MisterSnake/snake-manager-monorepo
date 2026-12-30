import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { MAX_LIGHTS, isEditableLight } from '../../models/graphicStyles';
import { num } from '../../utils';
import { fromHex, toHex } from '../base-color/hex';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { EntryList } from './entry-list';
import { RowButtonsComponent } from './row-buttons.component';

/** The lights a sphere fades through (`light_colors`), in order: a colour and an intensity each. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RowButtonsComponent, TemplatedBadgeComponent],
  selector: 'app-light-colors',
  template: `
    <p class="small text-body-secondary mb-2">Each light falls over the ones before it, so their order matters. The last one is at the brightest point.</p>
    @for (row of rows(); track $index; let i = $index; let last = $last) {
      <div class="d-flex flex-wrap align-items-center gap-2 mb-2 pb-2 border-bottom entry-row" [attr.data-row]="i">
        @if (row.editable) {
          <span class="d-flex align-items-center gap-2 flex-grow-1" style="flex-basis: 14rem">
          <input type="color" class="form-control form-control-color flex-shrink-0" id="{{key()}}_{{i}}_color" #color [attr.aria-label]="'Colour of light ' + (i + 1)"
            [value]="row.hex" (input)="setColor(i, color.value)">
          <input type="range" class="form-range" id="{{key()}}_{{i}}_intensity" #intensity min="0" max="100" [attr.aria-label]="'Intensity of light ' + (i + 1)"
            [value]="row.intensity" (input)="setIntensity(i, intensity.value)">
          <output class="small text-end" style="min-width: 3rem" for="{{key()}}_{{i}}_intensity">{{row.intensity}} %</output>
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
  readonly rows = computed(() => this.entries().map(entry => isEditableLight(entry)
    ? { editable: true as const, hex: toHex(entry), intensity: num(entry['intensity']) ?? 100 } : { editable: false as const, entry }));

  setColor(index: number, hex: string): void {
    const entry = this.entries()[index];
    if (isEditableLight(entry)) {
      this.replace(index, fromHex(hex, entry));
    }
  }

  setIntensity(index: number, value: string): void {
    const entry = this.entries()[index];
    if (isEditableLight(entry)) {
      this.replace(index, { ...entry, intensity: Number(value) });
    }
  }

  add(): void {
    this.append({ red: 255, green: 255, blue: 255, intensity: 60 });
  }
}
