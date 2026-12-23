import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { GraphicControl } from '../../models/graphicTemplate';
import { asRecord, num } from '../../utils';
import { fromHex, toHex } from '../base-color/base-color.component';

/**
 * A control per parameter of a graphic: a slider for a number between two limits, a number input for any other, and a
 * colour picker. It starts from the defaults and gives the values; nothing is saved.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-graphic-parameters',
  template: `
    @for (row of rows(); track row.control.name; let i = $index) {
      <div class="mb-2 graphic-parameter" [attr.data-name]="row.control.name">
        <label class="form-label small mb-0" for="{{key()}}_{{i}}">{{row.control.label}}</label>
        @if (row.control.type === 'color') {
          <input type="color" class="form-control form-control-color" id="{{key()}}_{{i}}" #color [value]="row.hex" (input)="setColor(row.control, color.value)">
        } @else if (row.slider) {
          <div class="d-flex align-items-center gap-2">
            <input type="range" class="form-range" id="{{key()}}_{{i}}" #range [min]="row.control.min" [max]="row.control.max" [step]="row.step"
              [value]="row.number" (input)="setNumber(row.control, range.value)">
            <output class="small" for="{{key()}}_{{i}}">{{row.number}}</output>
          </div>
        } @else {
          <input type="number" class="form-control form-control-sm w-auto" id="{{key()}}_{{i}}" #number [attr.min]="row.control.min" [attr.max]="row.control.max"
            [step]="row.step" [value]="row.number" (change)="setNumber(row.control, number.value); number.value = '' + current(row.control)">
        }
      </div>
    }`
})
export class GraphicParametersComponent {
  readonly controls = input.required<readonly GraphicControl[]>();
  /** The values chosen, by parameter; those missing are the defaults. */
  readonly values = input<Readonly<Record<string, unknown>>>({});
  readonly key = input('graphicParameter');
  readonly valuesChange = output<Record<string, unknown>>();

  readonly rows = computed(() => this.controls().map(control => {
    const { type, min, max } = control;
    const slider = type === 'number' && min !== undefined && max !== undefined;
    return {
      control, slider, number: this.current(control), hex: toHex(asRecord(this.valueOf(control))),
      // without a step of its own, a slider moves in whole numbers unless its range is short
      step: control.step ?? (slider ? (max - min >= 10 ? 1 : (max - min) / 100 || 1) : 'any')
    };
  }));

  private valueOf(control: GraphicControl): unknown {
    return this.values()[control.name] ?? control.value;
  }

  current(control: GraphicControl): number {
    return num(this.valueOf(control)) ?? control.min ?? 0;
  }

  setNumber(control: GraphicControl, text: string): void {
    const value = Number(text);
    if (text.trim() !== '' && Number.isFinite(value)) {
      this.set(control, Math.min(control.max ?? Infinity, Math.max(control.min ?? -Infinity, value)));
    }
  }

  setColor(control: GraphicControl, hex: string): void {
    this.set(control, fromHex(hex, asRecord(this.valueOf(control))));
  }

  private set(control: GraphicControl, value: unknown): void {
    this.valuesChange.emit({ ...this.values(), [control.name]: value });
  }
}
