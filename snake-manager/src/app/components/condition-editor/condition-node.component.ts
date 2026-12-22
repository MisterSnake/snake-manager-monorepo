import { JsonPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, forwardRef, inject, input, output } from '@angular/core';
import { TemplateUse, editableUse, referenceTo } from 'src/app/models/templateUse';
import { SectionContext } from '../section-parameters/section-context';
import { TemplateUseEditorComponent } from '../template-use-editor/template-use-editor.component';
import { VARIABLE_SCOPES } from 'src/app/models/action';
import { CONDITION_KINDS, Condition, RESTRICTED_CONDITION_KINDS } from 'src/app/models/condition';
import { NUMERIC_KINDS, NumericExpression, NumericKind } from 'src/app/models/numericExpression';
import { EngineVariable, variablesAt } from 'src/app/models/engineVariables';
import { isTemplateUse } from 'src/app/utils';
import { VariableSuggestion } from '../action-list/action-list.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { NumericNodeComponent } from '../numeric-node/numeric-node.component';

/**
 * One node of a condition tree, edited in place; its children are nodes of their own. It re-renders when `revision`
 * changes, since the model objects are mutable. The parent node removes and reorders it.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  // numeric-node and condition-node use each other (the condition of an "If"): either may be loaded first
  imports: [JsonPipe, TemplatedBadgeComponent, forwardRef(() => NumericNodeComponent), ConditionNodeComponent, TemplateUseEditorComponent],
  selector: 'app-condition-node',
  templateUrl: './condition-node.component.html'
})
export class ConditionNodeComponent {
  readonly node = input.required<Condition>();
  /** The prefix of this node's element ids. */
  readonly path = input.required<string>();
  readonly revision = input(0);
  readonly suggestions = input<readonly VariableSuggestion[]>([]);
  /** True for the condition of an "If": only what the game decides when it reads the field, and no author's variables. */
  readonly restricted = input(false);
  /** The numeric engine variables the numbers offer; null: all, as known while playing. */
  readonly variables = input<readonly EngineVariable[] | null>(null);
  readonly changed = output<void>();

  private readonly context = inject(SectionContext, { optional: true });
  /** The condition templates this node can be based on. */
  readonly templateOptions = computed(() => this.restricted() ? [] : this.context?.templatesOfKind('condition') ?? []);
  /** The node's template use, when it is based on a template the editor can edit. */
  readonly templateUse = computed(() => { this.revision(); const n = this.node(); return n.kind === 'raw' ? editableUse(n.raw) : null; });

  readonly kinds = computed(() => this.restricted() ? CONDITION_KINDS.filter(option => RESTRICTED_CONDITION_KINDS.includes(option.kind)) : CONDITION_KINDS);
  /** What a range limit can be: a number or a calculation (variables go inside one). */
  readonly boundKinds = NUMERIC_KINDS.filter(option => option.kind === 'number' || option.operation === true);
  /** The numeric engine variables: all of them are known while playing, unless the host narrows them. */
  readonly engineVariables = computed(() => this.variables() ?? variablesAt('play').filter(variable => variable.type === 'number'));
  readonly bounds = [{ bound: 'min', label: 'At least', empty: 'no minimum' }, { bound: 'max', label: 'At most', empty: 'no maximum' }] as const;
  readonly scopes = VARIABLE_SCOPES;

  /** Yes/no variables of the node's scope; number ones are not suggested. */
  readonly names = computed(() => {
    this.revision();
    const scope = this.node().scope;
    return this.suggestions().filter(suggestion => suggestion.scope === scope && suggestion.type !== 'number');
  });

  isTemplateUse(value: unknown): boolean {
    return isTemplateUse(value);
  }

  useChanged(use: TemplateUse): void {
    this.node().raw = use.getSnakeParams();
    this.changed.emit();
  }

  setKind(kind: string): void {
    if (kind === 'template') {
      const node = this.node();
      node.children = [];
      node.numbers = [];
      node.kind = 'raw';
      const option = this.templateOptions()[0];
      node.raw = option === undefined ? { template: '' } : referenceTo(option);
      this.changed.emit();
      return;
    }
    const found = CONDITION_KINDS.find(option => option.kind === kind);
    if (found !== undefined) {
      this.node().setKind(found.kind, this.restricted());
    }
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

  addChild(): void {
    this.node().add(this.restricted() ? Condition.of('always', true) : Condition.of('variable'));
    this.changed.emit();
  }

  removeChild(index: number): void {
    const node = this.node();
    node.children = node.children.filter((_, i) => i !== index);
    this.changed.emit();
  }

  moveChild(index: number, offset: number): void {
    const node = this.node();
    node.children = moved(node.children, index, offset);
    this.changed.emit();
  }

  addNumber(): void {
    const node = this.node();
    node.addNumber(node.kind === 'verify_range' && !this.restricted() ? Object.assign(new NumericExpression(), { kind: 'variable' }) : NumericExpression.number());
    if (node.kind === 'verify_range') {
      node.valueIsList = true;
    }
    this.changed.emit();
  }

  removeNumber(index: number): void {
    const node = this.node();
    node.numbers = node.numbers.filter((_, i) => i !== index);
    this.changed.emit();
  }

  moveNumber(index: number, offset: number): void {
    const node = this.node();
    node.numbers = moved(node.numbers, index, offset);
    this.changed.emit();
  }

  /** The number of a bound, null when it has none or holds a variable or calculation. */
  boundNumber(bound: 'min' | 'max'): number | null {
    const expression = this.node()[bound];
    return expression?.kind === 'number' ? expression.value : null;
  }

  /** True when the bound is a variable or a calculation, edited as a number of its own. */
  isExpression(bound: 'min' | 'max'): boolean {
    const expression = this.node()[bound];
    return expression !== null && expression.kind !== 'number';
  }

  /** Sets a bound; an empty field clears it. */
  setBound(bound: 'min' | 'max', input: HTMLInputElement): void {
    const node = this.node();
    const value = Number(input.value);
    if (input.value.trim() === '') {
      node[bound] = null;
    } else if (Number.isFinite(value)) {
      node[bound] = NumericExpression.number(value);
    }
    input.value = String(this.boundNumber(bound) ?? '');
    this.changed.emit();
  }

  /** The kinds a limit's selector offers; a variable saved on its own stays listed, to show what it is. */
  boundChoices(bound: 'min' | 'max'): NumericKind[] {
    const current = this.node()[bound]?.kind;
    return [...this.boundKinds.map(option => option.kind), ...(current === 'variable' || current === 'engine' ? [current] : [])];
  }

  /** Changes a bound from a number (or nothing) to a calculation. */
  setBoundKind(bound: 'min' | 'max', kind: string): void {
    const found = NUMERIC_KINDS.find(option => option.kind === kind);
    if (found === undefined || found.kind === 'number') {
      return;
    }
    const expression = NumericExpression.number(this.boundNumber(bound) ?? 0);
    expression.setKind(found.kind);
    this.node()[bound] = expression;
    this.changed.emit();
  }
}

function moved<T>(list: readonly T[], index: number, offset: number): T[] {
  const copy = [...list];
  const target = index + offset;
  if (target >= 0 && target < copy.length) {
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}
