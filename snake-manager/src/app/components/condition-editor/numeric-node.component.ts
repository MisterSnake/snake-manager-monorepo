import { JsonPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { VARIABLE_SCOPES } from 'src/app/models/action';
import { NUMERIC_KINDS, NumericExpression } from 'src/app/models/condition';
import { isTemplateUse } from 'src/app/utils';
import { VariableSuggestion } from '../action-list/action-list.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';

/**
 * One number of a condition, edited in place (see ConditionEditorComponent). It re-renders when `revision` changes,
 * since the model objects are mutable.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JsonPipe, TemplatedBadgeComponent, NumericNodeComponent],
  selector: 'app-numeric-node',
  templateUrl: './numeric-node.component.html'
})
export class NumericNodeComponent {
  readonly node = input.required<NumericExpression>();
  /** The prefix of this node's element ids. */
  readonly path = input.required<string>();
  readonly revision = input(0);
  readonly suggestions = input<readonly VariableSuggestion[]>([]);
  readonly changed = output<void>();

  readonly kinds = NUMERIC_KINDS;
  readonly scopes = VARIABLE_SCOPES;

  /** Number variables of the node's scope first; yes/no ones are not suggested. */
  readonly names = computed(() => {
    this.revision();
    const scope = this.node().scope;
    return this.suggestions().filter(suggestion => suggestion.scope === scope && suggestion.type !== 'boolean');
  });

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
