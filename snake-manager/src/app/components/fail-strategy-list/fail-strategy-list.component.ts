import { SchemaProblem } from 'src/app/engine/schema-validator';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { TemplateUse, editableUse, isLibrarySource, referenceTo } from 'src/app/models/templateUse';
import { SectionContext } from '../section-parameters/section-context';
import { TemplateUseEditorComponent } from '../template-use-editor/template-use-editor.component';
import {
  CountOrUnlimited, FailStrategy, FailStrategyList, GiveUpStrategy, InheritedStrategies, RawStrategy, SearchStrategy, SeparateMargins
} from 'src/app/models/failStrategy';
import { containsKeptValue } from 'src/app/utils';
import { fieldMoment } from 'src/app/models/engineVariables';
import { NumericExpression } from 'src/app/models/numericExpression';
import { NumericValueComponent } from '../numeric-value/numeric-value.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { TemplateOption } from 'src/app/variables/template-registry';

/** How a count is set: unset, a number, or without limit. */
export type CountMode = 'off' | 'count' | 'unlimited';

/** One cell of the margins table: the model field, its JSON name and the game's value when it is left empty. */
export interface MarginCell { key: keyof SeparateMargins; json: string; byDefault: number }

/** The separate margins, one column per kind of thing, in the order they are shown. */
export const SEPARATE_MARGIN_COLUMNS: readonly { label: string; margin: MarginCell; reduction: MarginCell }[] = [
  {
    label: 'Enemies',
    margin: { key: 'opponents', json: 'margin_oponents', byDefault: 6 },
    reduction: { key: 'variationOpponents', json: 'margin_variation_oponents', byDefault: 1 }
  },
  {
    label: 'Snake',
    margin: { key: 'snake', json: 'margin_snake', byDefault: 0 },
    reduction: { key: 'variationSnake', json: 'margin_variation_snake', byDefault: 1 }
  },
  {
    label: 'Items',
    margin: { key: 'items', json: 'margin_items', byDefault: 0 },
    reduction: { key: 'variationItems', json: 'margin_variation_items', byDefault: 1 }
  }
];

/**
 * An ordered list of placement failure strategies (a section's `default_strategy_item_fail` or an item's `fail`),
 * edited in place: the parent passes a working copy and saves it. Emits `changed` after every edit.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TemplatedBadgeComponent, TemplateUseEditorComponent, NumericValueComponent],
  selector: 'app-fail-strategy-list',
  styles: ['.margin-input { width: 7.5rem; } .margins-table th, .margins-table td { padding-left: 0; }'],
  templateUrl: './fail-strategy-list.component.html'
})
export class FailStrategyListComponent {
  readonly list = input.required<FailStrategyList>();
  /** The list holds one strategy (a `fail_strategy` template): no more can be added once it has one. */
  readonly single = input(false);
  /** A prefix for element ids. */
  readonly key = input.required<string>();
  /** What applies while the list is empty, shown read-only. */
  readonly inherited = input<InheritedStrategies | null>(null);
  /** What the game would reject in the saved list (paths inside the list's value: `/margin`, `/1/margin`). */
  readonly problems = input<readonly SchemaProblem[]>([]);
  readonly changed = output<void>();

  /** The list's strategies, published again after every edit (the strategies are mutable). */
  readonly rows = signal<readonly FailStrategy[]>([]);
  /** The extended explanation, opened with the ? button. */
  readonly helpOpen = signal(false);
  readonly separateMarginColumns = SEPARATE_MARGIN_COLUMNS;
  readonly moment = fieldMoment('default_strategy_item_fail');
  private readonly context = inject(SectionContext, { optional: true });
  /** The strategy templates a row can be based on. */
  readonly templateOptions = computed(() => this.context?.templatesOfKind('fail_strategy') ?? []);
  /** A library template is always a whole list (a Failure Strategy List), so a row using one is offered those. */
  optionsFor(use: TemplateUse): readonly TemplateOption[] {
    return !this.isLibrary(use) ? this.templateOptions()
      : this.context?.templatesOfKind('fail_strategy_list').filter(option => isLibrarySource(option.source)) ?? [];
  }

  /** A row based on a library template, which is a whole list. */
  isLibrary(use: TemplateUse): boolean {
    return isLibrarySource(use.source);
  }
  /** The keys of a strategy a row based on a template can override. */
  readonly strategyKeys = ['expand', 'retry', 'margin', 'margin_variation', 'ignore', 'another', 'discount_item'];
  private readonly uses = new WeakMap<RawStrategy, TemplateUse | null>();

  constructor() {
    effect(() => {
      const list = this.list();
      untracked(() => this.rows.set([...list.strategies]));
    });
  }

  isSearch(strategy: FailStrategy): strategy is SearchStrategy {
    return strategy instanceof SearchStrategy;
  }

  isGiveUp(strategy: FailStrategy): strategy is GiveUpStrategy {
    return strategy instanceof GiveUpStrategy;
  }

  isKept(strategy: RawStrategy): boolean {
    return containsKeptValue(strategy.value);
  }

  /** The row's template use, when it is based on a template the editor can edit. */
  useOf(strategy: FailStrategy): TemplateUse | null {
    if (!(strategy instanceof RawStrategy)) {
      return null;
    }
    if (!this.uses.has(strategy)) {
      this.uses.set(strategy, editableUse(strategy.value));
    }
    return this.uses.get(strategy) ?? null;
  }

  useChanged(strategy: FailStrategy, use: TemplateUse): void {
    if (strategy instanceof RawStrategy) {
      strategy.value = use.getSnakeParams();
      this.publish();
    }
  }

  addFromTemplate(): void {
    // an inner template is used with inner_template, a local one with 	emplate`r
    const option = this.templateOptions()[0];
    this.list().add(new RawStrategy(option === undefined ? { template: '' } : referenceTo(option)));
    this.publish();
  }

  addSearch(): void {
    this.list().add(new SearchStrategy());
    this.publish();
  }

  addGiveUp(): void {
    this.list().add(new GiveUpStrategy());
    this.publish();
  }

  remove(strategy: FailStrategy): void {
    this.list().remove(strategy);
    this.publish();
  }

  move(strategy: FailStrategy, offset: -1 | 1): void {
    this.list().move(strategy, offset);
    this.publish();
  }

  /** A field's variable or calculation, or null when the author goes back to a number. */
  setExpression(strategy: SearchStrategy | GiveUpStrategy, key: string, value: unknown): void {
    if (value === null) {
      delete strategy.kept[key];
      this.setNumber(strategy, key);
    } else {
      strategy.kept[key] = value;
      this.clearNumber(strategy, key);
    }
    this.publish();
  }

  /** Back from a variable: the counts need a number to stay chosen, the other fields are left empty. */
  private setNumber(strategy: SearchStrategy | GiveUpStrategy, key: string): void {
    if (strategy instanceof SearchStrategy) {
      if (key === 'expand' || key === 'retry') {
        strategy[key] = 1;
      }
    } else if (key === 'postpone') {
      strategy.postpone = 1;
    }
  }

  private clearNumber(strategy: SearchStrategy | GiveUpStrategy, key: string): void {
    if (strategy instanceof GiveUpStrategy) {
      if (key === 'postpone') {
        strategy.postpone = null;
      } else {
        strategy.times = null;
      }
      return;
    }
    if (key === 'expand' || key === 'retry') {
      strategy[key] = null;
    } else if (key === 'margin') {
      strategy.margin = null;
    } else if (key === 'margin_variation') {
      strategy.marginVariation = null;
    } else {
      const cell = SEPARATE_MARGIN_COLUMNS.flatMap(column => [column.margin, column.reduction]).find(c => c.json === key);
      if (cell !== undefined) {
        strategy.separate[cell.key] = null;
      }
    }
  }

  // ---------- search ----------

  countMode(value: CountOrUnlimited, kept?: unknown): CountMode {
    return value === true ? 'unlimited' : typeof value === 'number' || kept !== undefined ? 'count' : 'off';
  }

  setExpandMode(strategy: SearchStrategy, mode: string): void {
    strategy.expand = mode === 'count' && strategy.kept['expand'] !== undefined ? null : this.countFromMode(strategy.expand, mode);
    if (mode !== 'count') {
      delete strategy.kept['expand'];
    }
    this.publish();
  }

  setRetryMode(strategy: SearchStrategy, mode: string): void {
    strategy.retry = mode === 'count' && strategy.kept['retry'] !== undefined ? null : this.countFromMode(strategy.retry, mode);
    if (mode !== 'count') {
      delete strategy.kept['retry'];
    }
    this.publish();
  }

  setExpand(strategy: SearchStrategy, input: HTMLInputElement): void {
    const value = this.readNumber(input, 1, false);
    if (value !== undefined && value !== null) {
      strategy.expand = value;
    }
    this.publish(input, strategy.expand);
  }

  setRetry(strategy: SearchStrategy, input: HTMLInputElement): void {
    const value = this.readNumber(input, 1, false);
    if (value !== undefined && value !== null) {
      strategy.retry = value;
    }
    this.publish(input, strategy.retry);
  }

  setSeparateMargins(strategy: SearchStrategy, separate: boolean): void {
    strategy.setSeparateMargins(separate);
    this.publish();
  }

  setMargin(strategy: SearchStrategy, field: 'margin' | 'marginVariation', input: HTMLInputElement): void {
    const value = this.readNumber(input, 0, true);
    if (value !== undefined) {
      strategy[field] = value;
    }
    this.publish(input, strategy[field]);
  }

  setSeparateMargin(strategy: SearchStrategy, field: keyof SeparateMargins, input: HTMLInputElement): void {
    const value = this.readNumber(input, 0, true);
    if (value !== undefined) {
      strategy.separate[field] = value;
    }
    this.publish(input, strategy.separate[field]);
  }

  /**
   * True when the row is the list's last strategy, so a search that finds no cell discards the item. A single strategy
   * (a `fail_strategy` template) can be used anywhere in a list, so it is never taken as the last.
   */
  isLast(index: number): boolean {
    return !this.single() && index === this.rows().length - 1;
  }

  /** What a search does with its current settings, in plain words; `last`: no strategy follows it. */
  explainSearch(strategy: SearchStrategy, last = false): string {
    const area = strategy.expand === true
      ? 'Looks for a free cell anywhere on the board, starting at the item\'s own cell or region and growing outwards without limit.'
      : typeof strategy.expand === 'number' || strategy.kept['expand'] !== undefined
        ? `Looks for a free cell in the item's own cell or region, grown by ${this.amount(strategy.kept['expand'], strategy.expand, 'cell')} on every side.`
        : 'Looks for a free cell only in the item\'s own cell or region.';
    const discarded = 'the item is discarded, because there is no next strategy to go to';
    const retry = strategy.retry === true
      ? `If there is none, it tries again on every turn, without limit${last ? '' : ', so the strategies after this one are never used'}.`
      : typeof strategy.retry === 'number' || strategy.kept['retry'] !== undefined
        ? `If there is none, it tries again on each of the next ${this.amount(strategy.kept['retry'], strategy.retry, 'turn')}, and then ${last ? discarded : 'goes on to the next strategy'}.`
        : `If there is none, ${last ? discarded : 'it goes straight on to the next strategy'}.`;
    return `${area} ${retry}`;
  }

  /** What a give-up does with its current settings, in plain words. */
  explainGiveUp(strategy: GiveUpStrategy): string {
    const next = strategy.placeNext ? ' The next item waiting in the queue is placed in its place.' : '';
    const effects = ' When it is discarded, it counts as eaten towards the fruits needed to clear the map (no score and no growth).';
    const times = strategy.kept['times'];
    if (strategy.postpone === null && strategy.kept['postpone'] === undefined) {
      return `The item is discarded.${next}${strategy.takeEffects ? effects : ''}`;
    }
    const where = strategy.postpone === true
      ? 'goes back to the front of the queue of items waiting to be placed, and is tried again at the next placement'
      : `goes ${this.amount(strategy.kept['postpone'], strategy.postpone, 'place')} back in the queue of items waiting to be placed (queue places, not turns)`;
    const unlimited = strategy.times === null && times === undefined;
    const limit = unlimited
      ? ' There is no limit, so it is never discarded.'
      : ` After being postponed ${this.amount(times, strategy.times, 'time')}, it is discarded.`;
    return `The item is postponed: it ${where}.${limit}${next}${strategy.takeEffects && !unlimited ? effects : ''}`;
  }

  /** "3 cells", or "(Map level) cells" for a variable or calculation. */
  private amount(kept: unknown, count: unknown, word: string): string {
    return kept === undefined ? `${count} ${word}${count === 1 ? '' : 's'}` : `(${NumericExpression.load(kept).describe()}) ${word}s`;
  }

  // ---------- give up ----------

  setPlaceNext(strategy: GiveUpStrategy, placeNext: boolean): void {
    strategy.placeNext = placeNext;
    this.publish();
  }

  postponeMode(strategy: GiveUpStrategy): 'off' | 'front' | 'places' {
    return strategy.postpone === true ? 'front' : strategy.postpone === null && strategy.kept['postpone'] === undefined ? 'off' : 'places';
  }

  setPostponeMode(strategy: GiveUpStrategy, mode: string): void {
    if (mode !== 'places') {
      delete strategy.kept['postpone'];
    }
    strategy.postpone = mode === 'front' ? true : mode !== 'places' || strategy.kept['postpone'] !== undefined ? null
      : typeof strategy.postpone === 'number' ? strategy.postpone : 1;
    if (mode === 'off') {
      strategy.times = null;
      delete strategy.kept['times'];
    }
    this.publish();
  }

  setPostponePlaces(strategy: GiveUpStrategy, input: HTMLInputElement): void {
    const value = this.readNumber(input, 1, false);
    if (value !== undefined && value !== null) {
      strategy.postpone = value;
    }
    this.publish(input, strategy.postpone);
  }

  setTimes(strategy: GiveUpStrategy, input: HTMLInputElement): void {
    const value = this.readNumber(input, 1, true);
    if (value !== undefined) {
      strategy.times = value;
    }
    this.publish(input, strategy.times);
  }

  setTakeEffects(strategy: GiveUpStrategy, takeEffects: boolean): void {
    strategy.takeEffects = takeEffects;
    this.publish();
  }

  /** The count for a mode, keeping the current number when it stays a number. */
  private countFromMode(current: CountOrUnlimited, mode: string): CountOrUnlimited {
    if (mode === 'unlimited') {
      return true;
    }
    if (mode === 'count') {
      return typeof current === 'number' ? current : 1;
    }
    return null;
  }

  /**
   * The whole number typed, null for an empty field when `emptyAllowed`, or undefined when the input is not valid
   * (the field then shows the previous value again).
   */
  private readNumber(input: HTMLInputElement, min: number, emptyAllowed: boolean): number | null | undefined {
    if (input.value.trim() === '') {
      return emptyAllowed ? null : undefined;
    }
    const value = Number(input.value);
    return Number.isInteger(value) && value >= min ? value : undefined;
  }

  /** Publishes the edit; an input that was not accepted shows the model's value again. */
  private publish(input?: HTMLInputElement, value?: unknown): void {
    if (input !== undefined) {
      input.value = typeof value === 'number' ? String(value) : '';
    }
    this.rows.set([...this.list().strategies]);
    this.changed.emit();
  }

  /** The problems of the row at `index`, with the path inside the strategy (`margin`, `ignore/times`). */
  rowProblems(index: number): { key: string; message: string }[] {
    const single = this.list().savedAsSingle && index === 0;
    return this.problems().flatMap(problem => {
      const parts = problem.path.split('/').slice(1);
      if (parts[0] === String(index)) {
        return [{ key: parts.slice(1).join('/'), message: problem.message }];
      }
      return single && (parts.length === 0 || !/^\d+$/.test(parts[0])) ? [{ key: parts.join('/'), message: problem.message }] : [];
    });
  }

  /** True when the game would reject the field `key` (its JSON name) of the row at `index`. */
  invalid(index: number, key: string): boolean {
    return this.rowProblems(index).some(problem => problem.key === key);
  }
}
