import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { COLOR_STEPS, ColorOperation, ColorSource, ColorStep, StepAmount, newColorStep, stepDefinition } from '../../models/colorFormula';
import { Moment } from '../../models/engineVariables';
import { EntryList } from '../graphic-styles/entry-list';
import { RowButtonsComponent } from '../graphic-styles/row-buttons.component';
import { NumericValueComponent } from '../numeric-value/numeric-value.component';
import { ColorBaseComponent } from './color-base.component';

/** The most steps that can be added. */
export const MAX_STEPS = 10;

/** The steps that change a colour, in order: the amount of each, its other colour and the colour it leaves. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ColorBaseComponent, NumericValueComponent, RowButtonsComponent],
  selector: 'app-color-steps',
  // `expanded`: it holds more than its button
  host: { '[class.expanded]': 'offering() || rows().length > 0' },
  styles: `
    :host { display: block; }
    ol { list-style: none; margin: 0; padding: 0; }
    .step { display: grid; grid-template-columns: auto 1fr auto; gap: 0.25rem 0.65rem; padding: 0.6rem; margin-top: 0.5rem; background: #fff; border: 1px solid var(--ed-line); border-radius: 0.6rem; }
    .step-number { display: grid; place-items: center; width: 1.6rem; height: 1.6rem; border-radius: 50%; background: var(--ed-navy); color: #fff; font-size: 0.8rem; font-weight: 700; }
    .step-label { align-self: center; }
    .step-about { grid-column: 2 / -1; }
    .step-body { grid-column: 2 / -1; display: flex; flex-wrap: wrap; align-items: flex-start; gap: 0.5rem 1rem; }
    .step-amount { flex: 1 1 14rem; min-width: 0; }
    .step-number-input { width: 5.5rem; }
    .step-result { width: 1.6rem; height: 1.6rem; border: 1px solid rgba(0, 0, 0, 0.25); border-radius: 0.4rem; margin-right: 0.5rem; }
    .offered { display: grid; grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr)); gap: 0.4rem; margin-top: 0.5rem; padding: 0.6rem; background: var(--ed-soft); border: 1px solid var(--ed-line); border-radius: 0.6rem; }
    .offered-step { display: flex; flex-direction: column; text-align: left; padding: 0.45rem 0.6rem; background: #fff; border: 1px solid var(--ed-line); border-radius: 0.5rem; }
    .offered-step:is(:hover, :focus-visible) { border-color: var(--ed-link); background: var(--ed-tint); }
    @media (max-width: 575.98px) { .step-about, .step-body { grid-column: 1 / -1; } .step-tools { grid-column: 1 / -1; justify-self: end; } }`,
  template: `
    <ol [attr.aria-label]="label() + ': steps'">
      @for (row of rows(); track $index; let i = $index; let last = $last) {
        <li class="step" [attr.data-row]="i" [attr.data-operation]="row.step.operation">
          <span class="step-number" aria-hidden="true">{{i + 1}}</span>
          <span class="fw-semibold step-label">{{row.definition.label}}</span>
          <span class="d-flex align-items-start step-tools">
            @if (shades()[i]; as shade) {
              <span class="step-result" [style.background-color]="shade" title="The colour after this step" aria-hidden="true"></span>
            }
            <app-row-buttons [key]="key() + '_' + i" [name]="'step ' + (i + 1) + ', ' + row.definition.label" [first]="i === 0" [last]="last"
              (moved)="move(i, $event)" (removed)="remove(i)"></app-row-buttons>
          </span>
          <p class="small text-body-secondary mb-0 step-about">{{row.definition.about}}</p>
          <div class="step-body">
            @if (row.definition.second) {
              <app-color-base [value]="row.step.second" [sources]="sources()" [key]="key() + '_' + i + '_color'" [label]="row.definition.label + ': the other colour'"
                [sample]="seconds()[i] ?? null" (valueChange)="setSecond(i, $event)"></app-color-base>
            }
            @if (row.definition.amount; as amount) {
              <app-numeric-value class="step-amount" [value]="row.value" [moment]="moment()" [key]="key() + '_' + i + '_amount'" [label]="row.definition.label + ': ' + amount.label"
                [allowNegative]="amount.min < 0" [revision]="revision()" (valueChange)="setAmount(i, $event ?? amount.start)">
                <span class="d-flex align-items-center gap-2">
                  <input type="range" class="form-range flex-grow-1" id="{{key()}}_{{i}}_slider" #slider [min]="amount.min" [max]="amount.max" step="1"
                    [attr.aria-label]="row.definition.label + ': ' + amount.label" [value]="row.value" (input)="setAmount(i, +slider.value)">
                  <input type="number" class="form-control form-control-sm step-number-input" id="{{key()}}_{{i}}_number" #number [min]="amount.min" [max]="amount.max"
                    [attr.aria-label]="row.definition.label + ': ' + amount.label + (amount.unit ? ' (' + amount.unit + ')' : '')" [value]="row.value" (change)="setNumber(i, amount, number)">
                  <span class="small" aria-hidden="true">{{amount.unit}}</span>
                </span>
              </app-numeric-value>
            }
          </div>
        </li>
      }
    </ol>
    <button type="button" class="btn btn-outline-primary btn-sm" [class.mt-2]="!compact() || rows().length > 0" id="{{key()}}_add" [attr.aria-label]="compact() && !offering() ? 'Add a step: ' + label() : null" [disabled]="full() && !offering()" [attr.aria-expanded]="offering()"
      (click)="offer(!offering())">{{offering() ? 'Cancel' : 'Add a step'}}</button>
    @if (offering()) {
      <div class="offered" role="group" [attr.aria-label]="label() + ': step to add'" (keydown.escape)="offer(false); $event.stopPropagation()">
        @for (step of offered; track step.operation) {
          <button type="button" class="offered-step" [attr.data-step]="step.operation" (click)="add(step.operation)">
            <span class="d-block fw-semibold">{{step.label}}</span><span class="d-block small text-body-secondary">{{step.about}}</span>
          </button>
        }
      </div>
    }`
})
export class ColorStepsComponent extends EntryList {
  readonly limit = MAX_STEPS;
  readonly steps = computed(() => this.entries() as readonly ColorStep[]);
  readonly label = input.required<string>();
  readonly sources = input.required<readonly ColorSource[]>();
  readonly moment = input.required<Moment>();
  /** The colour after each step; none without an engine that gives it. */
  readonly shades = input<readonly (string | null)[]>([]);
  /** The other colour of each step. */
  readonly seconds = input<readonly (string | null)[]>([]);

  /** Its button stands beside other controls while there are no steps. */
  readonly compact = input(false);

  readonly offered = COLOR_STEPS;
  readonly offering = signal(false);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly after = inject(Injector);

  readonly rows = computed(() => this.steps().map(step => {
    const definition = stepDefinition(step.operation);
    return { step, definition, value: step.amount ?? definition.amount?.default };
  }));

  /** Shows or hides the steps that can be added, with the keyboard's focus on them or back on the button. */
  offer(open: boolean): void {
    this.offering.set(open);
    afterNextRender(() => this.element.nativeElement.querySelector<HTMLElement>(open ? '.offered-step' : `[id="${this.key()}_add"]`)?.focus(), { injector: this.after });
  }

  add(operation: ColorOperation): void {
    this.offering.set(false);
    this.append(newColorStep(operation));
  }

  setAmount(index: number, amount: unknown): void {
    this.replace(index, { ...this.steps()[index], amount });
  }

  setNumber(index: number, { min, max }: StepAmount, input: HTMLInputElement): void {
    const value = Number(input.value);
    const current = this.rows()[index].value;
    const accepted = input.value.trim() !== '' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : current;
    // written here too: the view does not refresh it when the amount already had that value
    input.value = String(accepted);
    if (accepted !== current) {
      this.setAmount(index, accepted);
    }
  }

  setSecond(index: number, second: unknown): void {
    this.replace(index, { ...this.steps()[index], second });
  }
}
