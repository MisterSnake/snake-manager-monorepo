import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ActionList } from 'src/app/models/action';
import { FruitData } from 'src/app/models/FruitData';
import { AmountSetting, ItemOnEat, ItemOnPut, ItemRepeat, QUEUE_MODES, QueueMode } from 'src/app/models/itemBehaviour';
import { ActionListComponent, VariableSuggestion } from '../action-list/action-list.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { fieldMoment } from 'src/app/models/engineVariables';
import { isEditableExpression } from 'src/app/utils';
import { NumericValueComponent } from '../numeric-value/numeric-value.component';

type AmountMode = 'default' | 'none' | 'number';
type EatAmount = 'addScore' | 'addToFruitCount' | 'growSnake';
type RepeatTrigger = 'none' | 'put' | 'eat';

/** The keys of the amounts, for templated values and element ids. */
const EAT_AMOUNT_KEYS: Readonly<Record<EatAmount, string>> = { addScore: 'add_score', addToFruitCount: 'add_to_fruit_count', growSnake: 'grow_snake' };

/**
 * What a fruit-list item does when placed and when eaten, how it repeats and how it uses the item queue. It edits
 * the item in place (never its position or its place in the list) and emits `changed` after every edit. Its view
 * refreshes on its own template events, since the model objects are mutable.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ActionListComponent, TemplatedBadgeComponent, NumericValueComponent],
  selector: 'app-item-behaviour',
  templateUrl: './item-behaviour.component.html'
})
export class ItemBehaviourComponent {
  readonly fruit = input.required<FruitData>();
  /** The prefix of element ids. */
  readonly key = input.required<string>();
  readonly suggestions = input<readonly VariableSuggestion[]>([]);
  /** True while the item has a condition that can hold the queue mode. */
  readonly queueModeOffered = input(false);
  readonly changed = output<void>();

  readonly queueModes = QUEUE_MODES;
  /** When the game reads an item's values. */
  readonly moment = fieldMoment('fruit_list');
  readonly eatAmounts: readonly { field: EatAmount; label: string; key: string }[] = [
    { field: 'addScore', label: 'Score', key: EAT_AMOUNT_KEYS.addScore },
    { field: 'addToFruitCount', label: 'Required fruits it counts for', key: EAT_AMOUNT_KEYS.addToFruitCount },
    { field: 'growSnake', label: 'Cells the snake grows', key: EAT_AMOUNT_KEYS.growSnake }
  ];

  /** The whole `on_put` or `on_eat` when a template sets it. */
  templatedEvent(key: 'on_put' | 'on_eat'): unknown {
    return this.fruit().templated[key];
  }

  /** One field of an event, when a template sets it (or it holds a value the editor cannot read). */
  templatedField(event: 'put' | 'eat', key: string): unknown {
    const value = this.kept(event, key);
    return isEditableExpression(value) ? undefined : value;
  }

  /** An amount's variable or calculation, or undefined. */
  expression(event: 'put' | 'eat', key: string): unknown {
    const value = this.kept(event, key);
    return isEditableExpression(value) ? value : undefined;
  }

  private kept(event: 'put' | 'eat', key: string): unknown {
    const fruit = this.fruit();
    return (event === 'put' ? fruit.onPut : fruit.onEat)?.templated[key];
  }

  setEatExpression(field: EatAmount, value: unknown): void {
    const eat = this.eat();
    this.setExpression(eat.templated, EAT_AMOUNT_KEYS[field], value);
    eat[field] = value === null ? this.amountFor('number', eat[field]) : null;
    this.changed.emit();
  }

  setWeightExpression(value: unknown): void {
    const put = this.put();
    this.setExpression(put.templated, 'discount_item', value);
    put.discountItem = value === null ? this.amountFor('number', put.discountItem) : null;
    this.changed.emit();
  }

  private setExpression(templated: Record<string, unknown>, key: string, value: unknown): void {
    if (value === null) {
      delete templated[key];
    } else {
      templated[key] = value;
    }
  }

  private eat(): ItemOnEat {
    return this.fruit().onEat ??= new ItemOnEat();
  }

  private put(): ItemOnPut {
    return this.fruit().onPut ??= new ItemOnPut();
  }

  amountMode(value: AmountSetting): AmountMode {
    return value === null || value === true ? 'default' : value === false ? 'none' : 'number';
  }

  eatAmount(field: EatAmount): AmountSetting {
    return this.fruit().onEat?.[field] ?? null;
  }

  setEatAmountMode(field: EatAmount, mode: string): void {
    const eat = this.eat();
    if (mode !== 'number') {
      delete eat.templated[EAT_AMOUNT_KEYS[field]];
    }
    eat[field] = this.amountFor(mode, eat[field]);
    this.changed.emit();
  }

  setEatAmount(field: EatAmount, input: HTMLInputElement): void {
    const eat = this.eat();
    eat[field] = this.number(input, eat[field]);
    this.changed.emit();
  }

  weight(): AmountSetting {
    return this.fruit().onPut?.discountItem ?? null;
  }

  setWeightMode(mode: string): void {
    const put = this.put();
    if (mode !== 'number') {
      delete put.templated['discount_item'];
    }
    put.discountItem = this.amountFor(mode, put.discountItem);
    this.changed.emit();
  }

  setWeight(input: HTMLInputElement): void {
    const put = this.put();
    put.discountItem = this.number(input, put.discountItem, 0);
    this.changed.emit();
  }

  staysOnBoard(): boolean {
    return this.fruit().onEat?.removeItem === false;
  }

  setStaysOnBoard(stays: boolean): void {
    this.eat().removeItem = stays ? false : null;
    this.changed.emit();
  }

  placesNext(): boolean {
    return this.fruit().onEat?.continueWithSecuency !== false;
  }

  setPlacesNext(placesNext: boolean): void {
    this.eat().continueWithSecuency = placesNext ? null : false;
    this.changed.emit();
  }

  /** The actions of an event (created empty on first use; an empty list is not saved). */
  actions(event: 'put' | 'eat'): ActionList {
    const target = event === 'put' ? this.put() : this.eat();
    return target.actions ??= new ActionList();
  }

  repeatTrigger(): RepeatTrigger {
    const fruit = this.fruit();
    return fruit.onPut?.repeats ? 'put' : fruit.onEat?.repeats ? 'eat' : 'none';
  }

  /** The repetition being edited, of the trigger that is on. */
  repeat(): ItemRepeat | null {
    const fruit = this.fruit();
    const repeat = fruit.onPut?.repeats ? fruit.onPut.repeat : fruit.onEat?.repeat;
    return repeat instanceof ItemRepeat ? repeat : null;
  }

  /** One trigger at a time: turning one on turns the other off. */
  setRepeatTrigger(trigger: string): void {
    const current = this.repeat()?.clone() ?? new ItemRepeat();
    const fruit = this.fruit();
    if (fruit.onPut?.repeats) {
      fruit.onPut.repeat = null;
    }
    if (fruit.onEat?.repeats) {
      fruit.onEat.repeat = null;
    }
    if (trigger === 'put') {
      this.put().repeat = current;
    } else if (trigger === 'eat') {
      this.eat().repeat = current;
    }
    this.changed.emit();
  }

  setRepeatLimited(limited: boolean): void {
    const repeat = this.repeat();
    if (repeat !== null) {
      repeat.quantity = limited && repeat.kept.quantity === undefined ? repeat.quantity ?? 1 : null;
      if (!limited) {
        delete repeat.kept.quantity;
      }
    }
    this.changed.emit();
  }

  setRepeatQuantity(input: HTMLInputElement): void {
    const repeat = this.repeat();
    const value = Number(input.value);
    if (repeat !== null && Number.isInteger(value) && value >= 1) {
      repeat.quantity = value;
    }
    input.value = String(repeat?.quantity ?? '');
    this.changed.emit();
  }

  setRepeatAtPosition(atPosition: boolean): void {
    const repeat = this.repeat();
    if (repeat !== null) {
      repeat.delay = atPosition && repeat.kept.delay === undefined ? repeat.delay ?? 0 : null;
      if (!atPosition) {
        delete repeat.kept.delay;
      }
    }
    this.changed.emit();
  }

  setRepeatDelay(input: HTMLInputElement): void {
    const repeat = this.repeat();
    const value = Number(input.value);
    if (repeat !== null && Number.isInteger(value) && value >= 0) {
      repeat.delay = value;
    }
    input.value = String(repeat?.delay ?? '');
    this.changed.emit();
  }

  /** The repetition's variable or calculation, or null when the author goes back to a number. */
  setRepeatExpression(field: 'quantity' | 'delay', value: unknown): void {
    const repeat = this.repeat();
    if (repeat === null) {
      return;
    }
    if (value === null) {
      delete repeat.kept[field];
      repeat[field] ??= field === 'quantity' ? 1 : 0;
    } else {
      repeat.kept[field] = value;
      repeat[field] = null;
    }
    this.changed.emit();
  }

  /** A repetition set by a template, or that the editor cannot read, in either event. */
  templatedRepeat(): unknown {
    return this.templatedField('put', 'enable_repeat') ?? this.templatedField('eat', 'enable_repeat');
  }

  queueMode(): QueueMode | null {
    return this.fruit().queueMode;
  }

  setQueueMode(mode: string): void {
    const found = QUEUE_MODES.find(option => option.mode === mode);
    if (found !== undefined) {
      this.fruit().queueMode = found.mode;
    }
    this.changed.emit();
  }

  private amountFor(mode: string, current: AmountSetting): AmountSetting {
    if (mode === 'none') {
      return false;
    }
    if (mode === 'number') {
      return typeof current === 'number' ? current : 1;
    }
    return null;
  }

  /** The number typed; an empty input or a number below `min` is not accepted, and the input shows the current one again. */
  private number(input: HTMLInputElement, current: AmountSetting, min = -Infinity): AmountSetting {
    const value = Number(input.value);
    const next = input.value.trim() !== '' && Number.isFinite(value) && value >= min ? value : current;
    input.value = typeof next === 'number' ? String(next) : '';
    return next;
  }
}
