import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, forwardRef, inject, input, output, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Subject } from 'rxjs';
import { Action, ActionList } from 'src/app/models/action';
import { Condition } from 'src/app/models/condition';
import { FailStrategyList } from 'src/app/models/failStrategy';
import { FruitData } from 'src/app/models/FruitData';
import { MapParameters } from 'src/app/models/mapParameters';
import { JsonObject, asRecord } from 'src/app/utils';
import { ActionListComponent } from '../action-list/action-list.component';
import { ConditionEditorComponent } from '../condition-editor/condition-editor.component';
import { FailStrategyListComponent } from '../fail-strategy-list/fail-strategy-list.component';
import { ItemGraphicsComponent } from '../item-graphics/item-graphics.component';
import { ItemBehaviourComponent } from '../item-behaviour/item-behaviour.component';
import { SectionCommand, SectionContext } from '../section-parameters/section-context';
import { SectionHostControls, SectionParametersComponent } from '../section-parameters/section-parameters.component';
import { TemplatableValueComponent, ValueKind } from '../templatable-value/templatable-value.component';

/** The model the type's editor edits, built once per body. */
type BodyModel =
  | { kind: 'fail_strategy' | 'fail_strategy_list'; list: FailStrategyList }
  | { kind: 'condition'; condition: Condition }
  | { kind: 'action' | 'action_list'; list: ActionList }
  | { kind: 'fruit_item'; fruit: FruitData; x: unknown; y: unknown; condition: Condition | null; fail: FailStrategyList }
  | { kind: 'map_section'; section: MapParameters; host: FormGroup<SectionHostControls>; events: Subject<SectionCommand> }
  | { kind: 'value'; valueKind: ValueKind; value: unknown };

const VALUE_KINDS: readonly string[] = ['number', 'quantity', 'axis_position'];

/**
 * A template's body, edited with the editor of its type: the strategy list, the condition builder, the action list, the
 * item's panels, the section editor (without its board) or a value field. The body is read once (`body` changes
 * identity to load another one); every edit emits the value to save, without the parameters (see TemplateLibrary).
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ActionListComponent, ConditionEditorComponent, FailStrategyListComponent, ItemBehaviourComponent, ItemGraphicsComponent, TemplatableValueComponent,
    forwardRef(() => SectionParametersComponent)],
  selector: 'app-template-body',
  templateUrl: './template-body.component.html'
})
export class TemplateBodyComponent {
  /** The kind and the value to edit; a new object loads a new body. */
  readonly body = input.required<{ kind: string; value: unknown }>();
  readonly key = input.required<string>();
  readonly valueChange = output<unknown>();

  private readonly context = inject(SectionContext, { optional: true });
  readonly suggestions = computed(() => this.context?.variableSuggestions() ?? []);

  constructor() {
    // a map section's body is edited in its own section editor: saving the section applies what is typed there
    const apply = () => { if (this.model()?.kind === 'map_section') { this.applySection(); } };
    this.context?.beforeSave.add(apply);
    // what cannot be saved there keeps the section that holds the template from being saved
    const blocked = () => { const model = this.model(); return model?.kind === 'map_section' && (model.host.controls.section?.hasError('zones') ?? false); };
    this.context?.blockers.add(blocked);
    inject(DestroyRef).onDestroy(() => { this.context?.beforeSave.delete(apply); this.context?.blockers.delete(blocked); });
    // and an edit there shows the Save button of the section that holds the template
    effect(onCleanup => {
      const model = this.model();
      if (model?.kind === 'map_section') {
        // the form also emits while the editor registers its controls: only an edit by the author counts
        const edits = model.host.valueChanges.subscribe(() => {
          if (model.host.dirty) {
            this.context?.markEdited();
          }
        });
        onCleanup(() => edits.unsubscribe());
      }
    });
  }
  /** Bumped on edits of the model (edited in place). */
  readonly revision = signal(0);

  readonly model = computed((): BodyModel | null => buildModel(this.body().kind, this.body().value));

  emit(): void {
    this.revision.update(n => n + 1);
    const model = this.model();
    if (model !== null) {
      const value = bodyValue(model);
      if (value !== undefined) {
        this.valueChange.emit(value);
      }
    }
  }

  setItemAxis(axis: 'x' | 'y', value: unknown): void {
    const model = this.model();
    if (model?.kind === 'fruit_item') {
      model[axis] = value;
      this.emit();
    }
  }

  setValue(value: unknown): void {
    const model = this.model();
    if (model?.kind === 'value') {
      model.value = value;
      this.revision.update(n => n + 1);
      this.valueChange.emit(value ?? 0);
    }
  }

  addCondition(): void {
    const model = this.model();
    if (model?.kind === 'fruit_item') {
      model.condition = Condition.of('variable');
      this.emit();
    }
  }

  removeCondition(): void {
    const model = this.model();
    if (model?.kind === 'fruit_item') {
      model.condition = null;
      this.emit();
    }
  }

  /** Writes the section editor's form into the body (the section editor saves on demand). */
  applySection(): void {
    const model = this.model();
    if (model?.kind === 'map_section') {
      model.events.next('save');
      // applied: a later change the author does not make must not count as an edit
      model.host.markAsPristine();
      this.emit();
    }
  }
}

/** No body yet: nothing, or the empty object a new template starts with. */
function isEmptyBody(value: unknown): boolean {
  return value === undefined || (typeof value === 'object' && value !== null && !Array.isArray(value) && Object.keys(value).length === 0);
}

function buildModel(kind: string, value: unknown): BodyModel | null {
  switch (kind) {
    case 'fail_strategy':
      // a new template's body is `{}`: no strategy yet, not an unreadable one
      return { kind, list: isEmptyBody(value) ? new FailStrategyList() : FailStrategyList.from(value) };
    case 'fail_strategy_list':
      return { kind, list: FailStrategyList.from(value ?? []) };
    case 'condition':
      return { kind, condition: value === undefined ? Condition.of('variable') : Condition.load(value) };
    case 'action':
    case 'action_list': {
      // a new template's body is `{}`: no action yet, not an unreadable one
      const list = isEmptyBody(value) ? new ActionList() : ActionList.from(value);
      if (list.actions.length === 0 && kind === 'action') {
        list.add(new Action());
      }
      return { kind, list };
    }
    case 'fruit_item': {
      const { x, y, ...rest } = asRecord(value);
      const fruit = new FruitData();
      fruit.loadConfiguration(rest);
      return { kind, fruit, x, y, condition: fruit.conditions, fail: fruit.fail ?? new FailStrategyList() };
    }
    case 'map_section': {
      const section = new MapParameters();
      section.loadConfiguration(value ?? {});
      return { kind, section, host: new FormGroup<SectionHostControls>({}), events: new Subject<SectionCommand>() };
    }
    default:
      return VALUE_KINDS.includes(kind) ? { kind: 'value', valueKind: kind as ValueKind, value } : null;
  }
}

function bodyValue(model: BodyModel): unknown {
  switch (model.kind) {
    case 'fail_strategy': {
      const saved = model.list.getSnakeParams();
      return Array.isArray(saved) ? saved[0] ?? {} : saved ?? {};
    }
    case 'fail_strategy_list':
      return model.list.getSnakeParams() ?? [];
    case 'condition':
      return model.condition.invalid ? undefined : model.condition.getSnakeParams();
    case 'action': {
      const action = model.list.actions[0];
      return action === undefined || (action.kind !== 'raw' && !action.complete) ? undefined : action.getSnakeParams();
    }
    case 'action_list':
      return model.list.getSnakeParams() ?? [];
    case 'fruit_item': {
      if (model.condition?.invalid === true) {
        return undefined;
      }
      model.fruit.conditions = model.condition;
      model.fruit.fail = model.fail.getSnakeParams() === null ? null : model.fail;
      const result: JsonObject = { ...model.fruit.getSnakeParams() };
      delete result['x'];
      delete result['y'];
      return {
        ...(model.x === undefined ? {} : { x: structuredClone(model.x) }),
        ...(model.y === undefined ? {} : { y: structuredClone(model.y) }),
        ...result
      };
    }
    case 'map_section':
      return model.section.getSnakeParams() ?? {};
    case 'value':
      return model.value;
  }
}
