import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { GraphicControl } from '../../models/graphicTemplate';
import { ColorFormula, ColorSource, isFixedColor } from '../../models/colorFormula';
import { num } from '../../utils';
import { ColorValueComponent } from '../color-value/color-value.component';
import { injectGraphicVariables } from '../graphic-view/graphic-variables';

const SOURCES: readonly ColorSource[] = ['map', 'background'];
const WALL_SOURCES: readonly ColorSource[] = [...SOURCES, 'cell'];

/**
 * A control per parameter of a graphic: a slider for a number between two limits, a number input for any other, and a
 * colour that can be a formula, sampled in the map being edited. It starts from the defaults and gives the values; nothing is saved.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ColorValueComponent],
  selector: 'app-graphic-parameters',
  styles: ':host { display: block; min-width: 0; }',
  template: `
    @for (row of rows(); track row.control.name; let i = $index) {
      <div class="mb-2 graphic-parameter" [attr.data-name]="row.control.name">
        @if (row.control.type === 'color') {
          <label class="form-label small mb-0" for="{{key()}}_{{i}}{{row.picker ? '' : '_source'}}">{{row.control.label}}</label>
          <app-color-value [value]="row.value" [sources]="row.control.wall ? wallSources : sources" [variables]="variables()?.values ?? null" [key]="key() + '_' + i"
            [label]="row.control.label" [clearable]="row.own" (valueChange)="setColor(row.control, $event)"></app-color-value>
        } @else if (row.slider) {
          <label class="form-label small mb-0" for="{{key()}}_{{i}}">{{row.control.label}}</label>
          <div class="d-flex align-items-center gap-2">
            <input type="range" class="form-range" id="{{key()}}_{{i}}" #range [min]="row.control.min" [max]="row.control.max" [step]="row.step"
              [value]="row.number" (input)="setNumber(row.control, range.value)">
            <output class="small" for="{{key()}}_{{i}}">{{row.number}}</output>
          </div>
        } @else {
          <label class="form-label small mb-0" for="{{key()}}_{{i}}">{{row.control.label}}</label>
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

  readonly sources = SOURCES;
  readonly wallSources = WALL_SOURCES;
  readonly variables = injectGraphicVariables();

  readonly rows = computed(() => this.controls().map(control => {
    const { type, min, max } = control;
    const slider = type === 'number' && min !== undefined && max !== undefined;
    return {
      control, slider, picker: type !== 'color' || isFixedColor(ColorFormula.load(this.valueOf(control))?.start), number: this.current(control), value: this.valueOf(control), own: (this.values()[control.name] ?? null) !== null,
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

  /** Null: the graphic's default again. */
  setColor(control: GraphicControl, value: unknown): void {
    if (value === null) {
      this.valuesChange.emit(Object.fromEntries(Object.entries(this.values()).filter(([name]) => name !== control.name)));
    } else {
      this.set(control, value);
    }
  }

  private set(control: GraphicControl, value: unknown): void {
    this.valuesChange.emit({ ...this.values(), [control.name]: value });
  }
}
