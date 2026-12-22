import { JsonPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, forwardRef, input, output } from '@angular/core';
import { VARIABLE_SCOPES } from 'src/app/models/action';
import { NUMERIC_KINDS, NumericExpression, NumericKind, OPERATION_SLOTS, OperationKind } from 'src/app/models/numericExpression';
import { EngineVariable, engineVariable, variableWarning } from 'src/app/models/engineVariables';
import { isTemplateUse } from 'src/app/utils';
import { VariableSuggestion } from '../action-list/action-list.component';
import { ConditionNodeComponent } from '../condition-editor/condition-node.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';

/**
 * One number of a condition or of a numeric field, edited in place (see ConditionEditorComponent and
 * NumericValueComponent). It re-renders when `revision` changes, since the model objects are mutable.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JsonPipe, TemplatedBadgeComponent, NumericNodeComponent, forwardRef(() => ConditionNodeComponent)],
  selector: 'app-numeric-node',
  templateUrl: './numeric-node.component.html'
})
export class NumericNodeComponent {
  readonly node = input.required<NumericExpression>();
  /** The prefix of this node's element ids. */
  readonly path = input.required<string>();
  readonly revision = input(0);
  readonly suggestions = input<readonly VariableSuggestion[]>([]);
  /** The engine variables the place offers. */
  readonly variables = input<readonly EngineVariable[]>([]);
  /** Whether the adventure's own variables can be read (only in conditions). */
  readonly authorVariables = input(true);
  /** The kinds this node can change to; null: all of them, and none hides the selector. Its terms offer all. */
  readonly choices = input<readonly NumericKind[] | null>(null);
  readonly changed = output<void>();

  readonly kinds = computed(() => {
    const choices = this.choices();
    return NUMERIC_KINDS.filter(option => (choices === null || choices.includes(option.kind))
      && (option.kind !== 'variable' || this.authorVariables()));
  });
  readonly scopes = VARIABLE_SCOPES;

  /** Number variables of the node's scope first; yes/no ones are not suggested. */
  readonly names = computed(() => {
    this.revision();
    const scope = this.node().scope;
    return this.suggestions().filter(suggestion => suggestion.scope === scope && suggestion.type !== 'boolean');
  });

  /** The chosen engine variable: what it is, and why it cannot be read here (null when it can). */
  chosen(): { variable: EngineVariable | null; offered: boolean; warning: string | null } {
    const name = this.node().name;
    const variable = engineVariable(name);
    const offered = this.variables().some(option => option.name === name);
    return { variable, offered, warning: variableWarning(name, this.variables()) };
  }

  setEngineName(name: string): void {
    this.node().name = name;
    this.changed.emit();
  }

  /** True for the operations that hold a list of terms the author can add to, remove and reorder. */
  isList(): boolean {
    const kind = this.node().kind;
    return kind in OPERATION_SLOTS && OPERATION_SLOTS[kind as OperationKind].shape === 'list';
  }

  /** The label of a term's slot ("Minimum", "Divisor"...); null in a list or beside a single term. */
  slotLabel(index: number): string | null {
    const kind = this.node().kind;
    if (!(kind in OPERATION_SLOTS) || OPERATION_SLOTS[kind as OperationKind].shape !== 'fixed') {
      return null;
    }
    return OPERATION_SLOTS[kind as OperationKind].labels[index] ?? null;
  }

  isTemplateUse(value: unknown): boolean {
    return isTemplateUse(value);
  }

  setKind(kind: string): void {
    const found = NUMERIC_KINDS.find(option => option.kind === kind);
    if (found !== undefined) {
      this.node().setKind(found.kind);
    }
    this.changed.emit();
  }

  setNumber(input: HTMLInputElement): void {
    const value = Number(input.value);
    if (input.value.trim() !== '' && Number.isFinite(value)) {
      this.node().value = value;
    }
    input.value = String(this.node().value);
    this.changed.emit();
  }

  setScope(scope: string): void {
    const found = VARIABLE_SCOPES.find(option => option.scope === scope);
    if (found !== undefined) {
      this.node().scope = found.scope;
    }
    this.changed.emit();
  }

  setName(name: string): void {
    this.node().name = name.trim();
    this.changed.emit();
  }

  addTerm(): void {
    const node = this.node();
    node.terms = [...node.terms, NumericExpression.number()];
    this.changed.emit();
  }

  removeTerm(index: number): void {
    const node = this.node();
    node.terms = node.terms.filter((_, i) => i !== index);
    this.changed.emit();
  }

  moveTerm(index: number, offset: number): void {
    const terms = [...this.node().terms];
    const target = index + offset;
    if (target >= 0 && target < terms.length) {
      [terms[index], terms[target]] = [terms[target], terms[index]];
      this.node().terms = terms;
    }
    this.changed.emit();
  }
}
