import { JsonPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { TemplateUse, editableUse, referenceTo } from 'src/app/models/templateUse';
import { SectionContext } from '../section-parameters/section-context';
import { TemplateUseEditorComponent } from '../template-use-editor/template-use-editor.component';
import {
  ACTION_OPERATIONS, Action, ActionAmount, ActionItem, RawAction, ActionList, ActionOperation, SCOPE_KEYS, VARIABLE_SCOPES, VariableScope
} from 'src/app/models/action';
import { isTemplateUse } from 'src/app/utils';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { fieldMoment } from 'src/app/models/engineVariables';
import { NumericValueComponent } from '../numeric-value/numeric-value.component';

/**
 * What a repeat left unset means in the list's place: once for a map start, always elsewhere. `place` is for a
 * template body, whose default depends on where the template is used.
 */
export type DefaultRepeat = 'once' | 'always' | 'place';

/** A variable name to suggest, with its scope and type. */
export interface VariableSuggestion {
  scope: VariableScope;
  name: string;
  type: 'boolean' | 'number' | null;
  /** True when the adventure uses it both as yes/no and as a number. */
  conflict?: boolean;
}

type ValueChoice = 'none' | 'yes' | 'no' | 'number' | ActionOperation;

const OPERATION_LABELS: Readonly<Record<ActionOperation, string>> = {
  add_to_value: 'Add', subtract_from_value: 'Subtract', multiply_value_by: 'Multiply by'
};

/**
 * An ordered list of actions (`set_conditions`), edited in place: the parent passes a working copy and saves it.
 * Emits `changed` after every edit. An action without a name or a value is shown but not saved.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JsonPipe, TemplatedBadgeComponent, TemplateUseEditorComponent, NumericValueComponent],
  selector: 'app-action-list',
  templateUrl: './action-list.component.html'
})
export class ActionListComponent {
  readonly list = input.required<ActionList>();
  /** A prefix for element ids. */
  readonly key = input.required<string>();
  readonly defaultRepeat = input<DefaultRepeat>('always');
  /** The variable names the adventure already uses, suggested while typing a name. */
  readonly suggestions = input<readonly VariableSuggestion[]>([]);
  /** The list holds one action (an `action` template): no more can be added once it has one. */
  readonly single = input(false);
  readonly changed = output<void>();

  readonly rows = signal<readonly ActionItem[]>([]);
  readonly scopes = VARIABLE_SCOPES;
  /** When the game reads actions: the score and other values that change during play are not offered. */
  readonly moment = fieldMoment('set_conditions');
  readonly operations = ACTION_OPERATIONS.map(operation => ({ operation, label: OPERATION_LABELS[operation] }));

  /** The suggestions of each scope, for the name field's list. */
  readonly suggestionsByScope = computed(() => {
    const byScope: Record<VariableScope, VariableSuggestion[]> = { global: [], map: [], life: [] };
    for (const suggestion of this.suggestions()) {
      byScope[suggestion.scope].push(suggestion);
    }
    return byScope;
  });

  constructor() {
    effect(() => {
      const list = this.list();
      untracked(() => this.rows.set([...list.actions]));
    });
  }

  isAction(item: ActionItem): item is Action {
    return item instanceof Action;
  }

  isTemplateUse(value: unknown): boolean {
    return isTemplateUse(value);
  }

  private readonly context = inject(SectionContext, { optional: true });
  /** The action templates a row can be based on. */
  readonly templateOptions = computed(() => this.context?.templatesOfKind('action') ?? []);
  readonly actionKeys = ['global_condition_name', 'map_condition_name', 'life_condition_name', 'set_value', 'repeat'];
  private readonly uses = new WeakMap<RawAction, TemplateUse | null>();

  /** The row's template use, when it is based on a template the editor can edit. */
  useOf(item: ActionItem): TemplateUse | null {
    if (!(item instanceof RawAction)) {
      return null;
    }
    if (!this.uses.has(item)) {
      this.uses.set(item, editableUse(item.value));
    }
    return this.uses.get(item) ?? null;
  }

  useChanged(item: ActionItem, use: TemplateUse): void {
    if (item instanceof RawAction) {
      item.value = use.getSnakeParams();
      this.publish();
    }
  }

  addFromTemplate(): void {
    // an inner template is used with inner_template, a local one with 	emplate`r
    const option = this.templateOptions()[0];
    this.list().add(new RawAction(option === undefined ? { template: '' } : referenceTo(option)));
    this.publish();
  }

  add(): void {
    this.list().add(new Action());
    this.publish();
  }

  remove(item: ActionItem): void {
    this.list().remove(item);
    this.publish();
  }

  setScope(action: Action, scope: string): void {
    const found = VARIABLE_SCOPES.find(option => option.scope === scope);
    if (found !== undefined) {
      action.scope = found.scope;
    }
    this.publish();
  }

  setName(action: Action, name: string): void {
    action.name = name.trim();
    this.publish();
  }

  /** Where an action's variable name is saved, for picking it as a template parameter. */
  nameField(action: Action): string {
    return SCOPE_KEYS[action.scope];
  }

  /** Where an action's number is saved: `set_value`, or its operation inside it. */
  amountField(action: Action): string {
    const choice = this.valueChoice(action);
    return ACTION_OPERATIONS.some(operation => operation === choice) ? `set_value.${choice}` : 'set_value';
  }

  valueChoice(action: Action): ValueChoice {
    const value = action.value;
    if (value === null) {
      return 'none';
    }
    if (value.kind !== 'set') {
      return value.kind;
    }
    return value.value === true ? 'yes' : value.value === false ? 'no' : 'number';
  }

  /** The number, variable or calculation of a value that has one. */
  amount(action: Action): ActionAmount | null {
    const value = action.value;
    if (value === null) {
      return null;
    }
    return value.kind === 'set' ? (typeof value.value === 'boolean' ? null : value.value) : value.amount;
  }

  /** The amount when it is a number. */
  numberAmount(action: Action): number | null {
    const amount = this.amount(action);
    return typeof amount === 'number' ? amount : null;
  }

  /** The amount's variable or calculation, or null when the author goes back to a number. */
  setExpression(action: Action, expression: unknown): void {
    const current = action.value;
    if (current === null) {
      return;
    }
    const amount = (expression ?? (current.kind === 'set' ? 0 : 1)) as ActionAmount;
    action.value = current.kind === 'set' ? { kind: 'set', value: amount } : { kind: current.kind, amount };
    this.publish();
  }

  setValueChoice(action: Action, choice: string): void {
    const amount = this.amount(action);
    if (choice === 'yes' || choice === 'no') {
      action.value = { kind: 'set', value: choice === 'yes' };
    } else if (choice === 'number') {
      action.value = { kind: 'set', value: amount ?? 0 };
    } else {
      const operation = ACTION_OPERATIONS.find(option => option === choice);
      action.value = operation === undefined ? null : { kind: operation, amount: amount ?? 1 };
    }
    this.publish();
  }

  setAmount(action: Action, input: HTMLInputElement): void {
    const value = Number(input.value);
    const current = action.value;
    if (input.value.trim() !== '' && Number.isFinite(value) && current !== null) {
      action.value = current.kind === 'set' ? { kind: 'set', value } : { kind: current.kind, amount: value };
    }
    input.value = String(this.numberAmount(action) ?? '');
    this.publish();
  }

  repeatChoice(action: Action): 'default' | 'always' | 'once' | 'count' {
    return action.repeat === null ? 'default' : action.repeat === true ? 'always' : action.repeat === false ? 'once' : 'count';
  }

  setRepeatChoice(action: Action, choice: string): void {
    action.repeat = choice === 'always' ? true : choice === 'once' ? false
      : choice === 'count' ? (typeof action.repeat === 'number' ? action.repeat : 2) : null;
    this.publish();
  }

  setRepeatCount(action: Action, input: HTMLInputElement): void {
    const value = Number(input.value);
    if (Number.isInteger(value) && value >= 1) {
      action.repeat = value;
    }
    input.value = typeof action.repeat === 'number' ? String(action.repeat) : '';
    this.publish();
  }

  /** A warning about the variable's type: used both ways elsewhere, or set here with the other type. */
  typeWarning(action: Action): string | null {
    const known = this.suggestionsByScope()[action.scope].find(suggestion => suggestion.name === action.name);
    if (known === undefined) {
      return null;
    }
    if (known.conflict) {
      return 'This variable is used both as yes/no and as a number.';
    }
    const type = action.valueType;
    return type !== null && known.type !== null && known.type !== type
      ? `Elsewhere this variable holds ${known.type === 'boolean' ? 'yes/no' : 'a number'}.`
      : null;
  }

  private publish(): void {
    this.rows.set([...this.list().actions]);
    this.changed.emit();
  }
}
