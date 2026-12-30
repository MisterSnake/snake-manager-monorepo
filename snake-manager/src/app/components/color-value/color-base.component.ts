import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { COLOR_SOURCES, ColorSource, colorSource, plainColor, sourceReference } from '../../models/colorFormula';
import { asRecord } from '../../utils';
import { fromHex, toHex } from '../base-color/hex';

const FIXED = 'fixed';

/** A fixed colour, with its picker, or one of the map, with a sample of it. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-color-base',
  styles: `
    :host { display: inline-flex; max-width: 100%; align-items: center; gap: 0.5rem; }
    .swatch { width: 2.75rem; height: 2.25rem; border: 1px solid rgba(0, 0, 0, 0.25); border-radius: 0.5rem; flex-shrink: 0; }
    .form-control-color { flex-shrink: 0; }
    select { min-width: 0; text-overflow: ellipsis; }`,
  template: `
    @if (fixed(); as hex) {
      <input type="color" class="form-control form-control-color" id="{{key()}}" #color [attr.aria-label]="label()" [value]="hex" (input)="pick(color.value)">
    } @else if (sample(); as hex) {
      <span class="swatch" [style.background-color]="hex" aria-hidden="true"></span>
    }
    @if (options().length > 0) {
      <select class="form-select form-select-sm w-auto" id="{{key()}}_source" #source [attr.aria-label]="label() + ': where it comes from'" (change)="choose(source.value)">
        <option value="fixed" [selected]="current() === null">Fixed colour</option>
        @for (option of options(); track option.source) {
          <option [value]="option.source" [selected]="option.source === current()">{{option.label}}</option>
        }
      </select>
    }`
})
export class ColorBaseComponent {
  readonly value = input.required<unknown>();
  /** The colours of the map it can be. */
  readonly sources = input.required<readonly ColorSource[]>();
  /** Id of the picker, and prefix of the others. */
  readonly key = input.required<string>();
  readonly label = input.required<string>();
  /** What the value is in the map being edited, `#rrggbb`; null: not known. */
  readonly sample = input<string | null>(null);
  readonly valueChange = output<unknown>();

  readonly current = computed(() => colorSource(this.value()));
  readonly fixed = computed(() => {
    const value = this.value();
    return plainColor(value) === null ? null : toHex(asRecord(value));
  });
  /** A saved one that does not belong here stays until it is changed. */
  readonly options = computed(() => {
    const current = this.current();
    const sources = this.sources();
    return [...sources, ...(current !== null && !sources.includes(current) ? [current] : [])].map(source => ({ source, label: COLOR_SOURCES[source].label }));
  });

  pick(hex: string): void {
    const value = this.value();
    this.valueChange.emit(fromHex(hex, asRecord(value)));
  }

  choose(choice: string): void {
    const source = this.options().find(option => option.source === choice)?.source;
    // a fixed colour starts at the one that was seen
    this.valueChange.emit(choice === FIXED || source === undefined ? fromHex(this.sample() ?? '#808080') : sourceReference(source));
  }
}
