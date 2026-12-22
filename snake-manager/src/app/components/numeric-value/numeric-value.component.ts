import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { Moment, variableWarning, variablesAt } from 'src/app/models/engineVariables';
import { NumericExpression, NumericKind, OPERATIONS } from 'src/app/models/numericExpression';
import { isEngineExpression } from 'src/app/utils';
import { NumericNodeComponent } from '../numeric-node/numeric-node.component';

/** `variable`: a value saved as a variable on its own. It is kept, but cannot be chosen. */
type ValueMode = 'number' | 'variable' | 'calculation';

const NO_KINDS: readonly NumericKind[] = [];

/**
 * A numeric field's value: a number or a calculation, whose terms can be engine variables. While it is a number the
 * field's own control, projected here, edits it. `valueChange` sends the calculation to save, only when it is complete
 * (until then the host keeps the value it had), and null when the author goes back to a number.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NumericNodeComponent],
  selector: 'app-numeric-value',
  templateUrl: './numeric-value.component.html'
})
export class NumericValueComponent {
  /** The value the host holds: a number, an engine variable, a calculation or nothing. */
  readonly value = input.required<unknown>();
  /** When the game reads the field: calculations offer the variables known then. */
  readonly moment = input.required<Moment>();
  /** The prefix of element ids. */
  readonly key = input.required<string>();
  /** The field's name, for the accessible names of the controls. */
  readonly label = input.required<string>();
  /** True where the value can be negative (an action's amount, the effects of an item): only then is "Negative" offered as the calculation itself. */
  readonly allowNegative = input(false);
  /** True for a field that only takes a number: its control is shown without the selector. */
  readonly numberOnly = input(false);
  /** A new one reloads the value even when it looks the same (the host cancelled). */
  readonly revision = input<unknown>(null);
  readonly valueChange = output<unknown>();

  /** The numeric variables known then: a yes/no one ("On mobile") is not a number. */
  readonly variables = computed(() => variablesAt(this.moment()).filter(variable => variable.type === 'number'));
  /** Bumped on edits of the working copy (edited in place). */
  readonly edits = signal(0);
  /** A calculation shows as one line until the author opens it. */
  readonly open = linkedSignal(() => { this.revision(); return false; });

  /** A working copy of the calculation (or saved variable); null while the value is a number. */
  readonly working = linkedSignal<{ value: unknown; revision: unknown }, NumericExpression | null>({
    source: () => ({ value: this.value(), revision: this.revision() }),
    computation: ({ value, revision }, previous) => {
      const kept = previous?.value;
      // what this component just sent comes back: the same copy stays, so the controls keep the focus
      if (kept && previous.source.revision === revision && JSON.stringify(kept.getSnakeParams()) === JSON.stringify(value)) {
        return kept;
      }
      return isEngineExpression(value) ? NumericExpression.load(value) : null;
    }
  });

  readonly mode = computed((): ValueMode => {
    this.edits();
    const node = this.working();
    return node === null ? 'number' : node.kind === 'engine' ? 'variable' : 'calculation';
  });
  /** The calculation's own kind selector is hidden: the one of the field chooses the operation. */
  readonly noKinds = NO_KINDS;
  /** The operations to offer: "Negative" only where it can be used, or while the value already is one (kept until changed). */
  readonly operations = computed(() => {
    this.edits();
    return OPERATIONS.filter(option => option.kind !== 'minus' || this.allowNegative() || this.working()?.kind === 'minus');
  });
  /** Why the field cannot read a variable saved on its own; null when it can. */
  readonly warning = computed(() => this.mode() === 'variable' ? variableWarning(this.working()?.name ?? '', this.variables()) : null);
  readonly summary = computed(() => { this.edits(); return this.working()?.describe() ?? ''; });
  readonly invalid = computed(() => { this.edits(); return this.working()?.invalid ?? false; });

  setMode(mode: string): void {
    if (mode === 'number') {
      this.working.set(null);
      this.edits.update(n => n + 1);
      this.valueChange.emit(null);
      return;
    }
    const operation = OPERATIONS.find(option => option.kind === mode);
    if (operation === undefined) {
      return;
    }
    const value = this.value();
    const node = this.working()?.clone() ?? NumericExpression.number(typeof value === 'number' ? value : 0);
    node.setKind(operation.kind);
    if (this.mode() !== 'calculation') {
      this.open.set(true);
    }
    this.working.set(node);
    this.edited();
  }

  edited(): void {
    this.edits.update(n => n + 1);
    const node = this.working();
    if (node !== null && !node.invalid) {
      this.valueChange.emit(node.getSnakeParams());
    }
  }
}
