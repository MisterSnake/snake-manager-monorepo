import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import type { VariablesMotor } from '../../engine/snake-engine';
import { ColorFormula, ColorSource, ColorStep, describeSteps } from '../../models/colorFormula';
import { Moment } from '../../models/engineVariables';
import { SectionContext } from '../section-parameters/section-context';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { ColorBaseComponent } from './color-base.component';
import { injectColorSampler } from './color-sample';
import { ColorStepsComponent } from './color-steps.component';

const BLACK = { red: 0, green: 0, blue: 0 };

/**
 * A colour that takes formulas: where it starts and the steps that change it, with a sample of the result as the engine
 * (1.10.0 or later) calculates it. What it cannot edit is shown read-only. `valueChange` sends the value to save. What is
 * projected goes under the starting colour.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ColorBaseComponent, ColorStepsComponent, TemplatedBadgeComponent],
  selector: 'app-color-value',
  styles: `
    :host { display: block; max-width: 48rem; }
    .compact { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
    .compact > * { min-width: 0; max-width: 100%; }
    .compact > .expanded, .compact > p { flex-basis: 100%; }
    .steps-toggle { text-align: left; }
    .result { display: inline-flex; align-items: center; gap: 0.5rem; margin-left: auto; font-size: 0.875rem; }
    .result-swatch { width: 4.5rem; height: 2.25rem; border: 1px solid rgba(0, 0, 0, 0.25); border-radius: 0.5rem; }`,
  template: `
    @if (formula(); as formula) {
      <div role="group" [attr.aria-label]="label()" [class.compact]="compact()">
        <div class="d-flex flex-wrap align-items-center gap-2">
          <app-color-base [value]="formula.start" [sources]="sources()" [key]="key()" [label]="formula.steps.length > 0 ? label() + ': starting colour' : label()"
            [sample]="samples().start" (valueChange)="setStart($event)"></app-color-base>
          @if (formula.steps.length > 0 && samples().result; as result) {
            <span class="result"><i class="fas fa-arrow-right" aria-hidden="true"></i> Result
              <span class="result-swatch" role="img" [style.background-color]="result" [attr.data-color]="result" [attr.aria-label]="'Result: ' + result"></span></span>
          }
          @if (sampledLevel()) { <span class="small text-body-secondary sampled-level">On level 1</span> }
        </div>
        <ng-content></ng-content>
        @if (formula.uses('cell')) {
          @if (sources().includes('cell')) {
            <p class="small text-body-secondary mt-1 mb-0 each-wall">{{cellNote() || "Each wall gets its own shade of the map's colour" + (samples().start ? ': this is one example.' : '.')}}</p>
          } @else {
            <p class="small text-danger mt-1 mb-0 only-walls">Only the graphics of walls have this colour: the game cannot draw this one.</p>
          }
        }
        @if (compact() && formula.steps.length > 0) {
          <button type="button" class="btn btn-sm btn-link p-0 steps-toggle" id="{{key()}}_steps" [attr.aria-expanded]="open()" (click)="open.set(!open())">{{open() ? 'Hide the steps' : describe(formula.steps)}}</button>
        }
        @if (!compact() || open() || formula.steps.length === 0) {
        <app-color-steps [compact]="compact()" [revision]="revision()" [entries]="formula.steps" [key]="key() + '_step'" [label]="label()" [sources]="sources()" [moment]="moment()"
          [shades]="samples().steps" [seconds]="samples().seconds" (entriesChange)="setSteps($event)"></app-color-steps>
        }
      </div>
    } @else if (clearable()) {
      <app-templated-badge [value]="value()" clearable="always" (cleared)="valueChange.emit(null)"></app-templated-badge>
    } @else {
      <span class="small kept-default">Set inside the graphic.</span>
      <button type="button" class="btn btn-outline-secondary btn-sm ms-2" id="{{key()}}_replace" [attr.aria-label]="'Choose another colour: ' + label()" (click)="valueChange.emit(grey)">Choose another colour</button>
    }`
})
export class ColorValueComponent {
  /** A colour, a variable, a formula or anything else a colour was saved with. */
  readonly value = input.required<unknown>();
  /** The colours of the map it can start from: `cell` only where it is the colour of a wall. */
  readonly sources = input<readonly ColorSource[]>(['map', 'background']);
  /** When the game reads it: the amounts offer the values known then. */
  readonly moment = input<Moment>('map5');
  /** The variables to calculate the sample with; null: the engine's own examples. */
  readonly variables = input<Partial<VariablesMotor> | null>(null);
  /** Id of the picker, and prefix of the others. */
  readonly key = input.required<string>();
  readonly label = input.required<string>();
  /** Whether a value that cannot be edited can be cleared; if not, it is the default of its place and can be replaced. */
  readonly clearable = input(true);
  /** Whether the channels of a fixed start can be calculations. */
  readonly calculated = input(false);
  /** In a narrow place: loaded steps are folded to a line that says them. */
  readonly compact = input(false);
  /** What to say of the colour generated for each wall, instead of the usual. */
  readonly cellNote = input('');
  /** A new one reloads the calculations (the host cancelled). */
  readonly revision = input<unknown>(null);
  /** The value to save; null: cleared. */
  readonly valueChange = output<unknown>();

  readonly grey = { red: 128, green: 128, blue: 128 };
  readonly formula = computed(() => ColorFormula.load(this.value() ?? BLACK, this.calculated()));
  readonly describe = describeSteps;
  /** Whether folded steps are shown. */
  readonly open = signal(false);
  private readonly sampler = injectColorSampler();
  private readonly section = inject(SectionContext, { optional: true });
  /** In a section of every map there is no level: the sample is that of the first. */
  readonly sampledLevel = computed(() => this.section !== null && this.section.place().mapIndex === null && JSON.stringify(this.value() ?? null).includes('map_current_level'));

  readonly samples = computed(() => {
    const formula = this.formula();
    if (formula === null) {
      return { start: null, steps: [], seconds: [], result: null };
    }
    const steps = formula.steps.map((_, i) => this.sample(new ColorFormula(formula.start, formula.steps.slice(0, i + 1)).getSnakeParams()));
    return {
      start: this.sample(formula.start), steps, result: steps.at(-1) ?? null,
      seconds: formula.steps.map(({ second }) => second === undefined ? null : this.sample(second))
    };
  });

  private sample(color: unknown): string | null {
    return this.sampler(color, this.variables(), this.sources());
  }

  setStart(start: unknown): void {
    this.emit(new ColorFormula(start, this.formula()?.steps));
  }

  setSteps(steps: readonly unknown[]): void {
    this.open.set(true);
    this.emit(new ColorFormula(this.formula()?.start ?? BLACK, steps as readonly ColorStep[]));
  }

  private emit(formula: ColorFormula): void {
    this.valueChange.emit(formula.getSnakeParams());
  }
}
