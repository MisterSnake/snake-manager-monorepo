import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, output, signal, untracked } from '@angular/core';
import { MapRange } from 'src/app/models/MapRange';
import { TemplateUse, referenceTo } from 'src/app/models/templateUse';
import { TemplateOption, optionKey } from 'src/app/variables/template-registry';
import { PublicTemplateSearchComponent } from '../public-template-search/public-template-search.component';
import { JsonObject, TEMPLATE_USE_KEYS, asRecord, isEditableExpression, isTemplateUse, num } from 'src/app/utils';
import { AdventureContext } from 'src/app/variables/adventure-context';
import { ValuePlace, resolveAt } from 'src/app/engine/template-preview';
import { SectionContext } from '../section-parameters/section-context';
import { TemplatableValueComponent } from '../templatable-value/templatable-value.component';
import { TemplateUseEditorComponent } from '../template-use-editor/template-use-editor.component';
import { Condition } from 'src/app/models/condition';
import { FailStrategyList, InheritedStrategies } from 'src/app/models/failStrategy';
import { FruitData } from 'src/app/models/FruitData';
import { VariableSuggestion } from '../action-list/action-list.component';
import { ConditionEditorComponent } from '../condition-editor/condition-editor.component';
import { ItemGraphicsComponent } from '../item-graphics/item-graphics.component';
import { ItemBehaviourComponent } from '../item-behaviour/item-behaviour.component';
import { FailStrategyListComponent } from '../fail-strategy-list/fail-strategy-list.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';

/**
 * The selected fruit-list item's own settings. It edits the board's working copy of the item in place (the board
 * saves it with the map) and emits `changed` after every edit.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConditionEditorComponent, FailStrategyListComponent, ItemBehaviourComponent, ItemGraphicsComponent, PublicTemplateSearchComponent, TemplatedBadgeComponent, TemplatableValueComponent, TemplateUseEditorComponent],
  selector: 'app-fruit-list-detail',
  templateUrl: './fruit-list-detail.component.html',
  styleUrls: ['./fruit-list-detail.component.css']
})
export class FruitListDetailComponent {
  readonly fruit = input.required<FruitData>();
  /** The strategies the item uses while it has none of its own. */
  readonly inheritedStrategies = input<InheritedStrategies | null>(null);
  /** The variable names to suggest. */
  readonly suggestions = input<readonly VariableSuggestion[]>([]);
  /** The names of the other items of the same list: a name must be unique in it. */
  readonly takenNames = input<readonly string[]>([]);
  readonly changed = output<void>();

  /** True while the name typed is used by another item of the list: it is not applied. */
  readonly nameTaken = signal(false);

  /** Applies the name typed, unless another item of the list has it (an empty name removes it). */
  setName(input: HTMLInputElement): void {
    const name = input.value.trim();
    const taken = name !== '' && this.takenNames().some(other => other.toLowerCase() === name.toLowerCase());
    this.nameTaken.set(taken);
    if (taken) {
      return;
    }
    input.value = name;
    const value = name === '' ? null : name;
    if (value !== this.fruit().name) {
      this.fruit().name = value;
      this.changed.emit();
    }
  }

  private readonly context = inject(SectionContext, { optional: true });
  /** Bumped on edits of the item made here (it is edited in place). */
  private readonly revision = signal(0);
  /** The item templates (archetypes) it can be based on. */
  readonly archetypes = computed(() => this.context?.templatesOfKind('fruit_item') ?? []);
  /** Position templates: offered for x and y (a template per device makes the position differ per device). */
  readonly positionTemplates = computed(() => this.context?.templatesOfKind('axis_position') ?? []);
  /** The templates the item is based on, in the order they are applied. */
  readonly bases = computed(() => { this.revision(); return [...this.fruit().bases]; });
  /** The templates that can still be added (each one once). */
  readonly freeArchetypes = computed(() => {
    const used = new Set(this.bases().map(use => optionKey({ name: use.name ?? '', source: use.source ?? undefined })));
    return this.archetypes().filter(option => !used.has(optionKey(option)));
  });
  readonly publicArchetypes = computed(() => this.freeArchetypes().filter(option => option.source === 'public'));
  readonly localArchetypes = computed(() => this.freeArchetypes().filter(option => option.source === undefined));
  readonly userArchetypes = computed(() => this.freeArchetypes().filter(option => option.source === 'user'));
  readonly innerArchetypes = computed(() => this.freeArchetypes().filter(option => option.source === 'inner'));
  readonly optionKey = optionKey;
  /** A `t_complement` list the editor cannot read: kept unchanged and shown read-only. */
  readonly keptComplement = computed(() => { this.revision(); return this.fruit().templated['t_complement']; });
  readonly repeat = computed(() => { this.revision(); return this.fruit().repeat; });
  /** The saved value of an axis: a cell, a range, a template use or nothing. */
  readonly axes = computed(() => { this.revision(); const saved = this.fruit().getSnakeParams(); return { x: saved['x'], y: saved['y'] }; });

  private readonly adventure = inject(AdventureContext, { optional: true });
  /** The axes the item's templates set, as the engine resolves them; null while unknown (no engine, not resolvable). */
  readonly templateAxes = signal<{ x: boolean; y: boolean } | null>(null);
  private resolveRuns = 0;
  /** The item's template uses alone, as saved (null: it uses none): what its templates give it. */
  readonly basesOnly = computed((): JsonObject | null => {
    this.revision();
    const saved = this.fruit().getSnakeParams();
    const uses = Object.entries(saved).filter(([key]) => (TEMPLATE_USE_KEYS as readonly string[]).includes(key));
    return uses.length === 0 ? null : Object.fromEntries(uses);
  }, { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) }); // other edits of the item do not resolve again
  /**
   * The axes whose template position the item does not use, because it has its own (its own values win): shown so
   * that a position set by the template is not ignored unnoticed.
   */
  readonly ignoredTemplateAxes = computed(() => {
    const set = this.templateAxes();
    const own = this.axes();
    return set === null ? [] : (['x', 'y'] as const).filter(axis => set[axis] && own[axis] !== undefined);
  });

  /** A working copy of the item's condition: written to the item only while it is valid. Null: always present. */
  readonly condition = linkedSignal(() => this.fruit().conditions?.clone() ?? null);
  /** True when the author just added the condition: the builder then starts open, not collapsed. */
  readonly conditionIsNew = linkedSignal<boolean>(() => {
    this.fruit();
    return false;
  });
  readonly templatedConditions = computed(() => this.fruit().templated['conditions']);

  /** The item's `fail`, or a new empty list given to the item on its first edit; null when a template sets it. */
  readonly failStrategies = computed(() => {
    const fruit = this.fruit();
    return fruit.templated['fail'] === undefined ? fruit.fail ?? new FailStrategyList() : null;
  });

  readonly templatedFail = computed(() => this.fruit().templated['fail']);

  constructor() {
    effect(() => {
      const value = this.basesOnly();
      const place = this.context?.place() ?? { mapIndex: null, device: 'general' as const };
      // resolve again when the saved templates or their expansion change
      this.adventure?.configuration();
      this.adventure?.expanded();
      untracked(() => void this.resolveTemplateAxes(value, place));
    });
  }

  /** Finds which axes the item's templates set, for each device that reads the section (any of them counts). */
  private async resolveTemplateAxes(value: JsonObject | null, place: ValuePlace): Promise<void> {
    const run = ++this.resolveRuns;
    this.templateAxes.set(null);
    if (value === null || this.adventure === null) {
      return;
    }
    const tools = await this.adventure.tools();
    const source = tools === null ? null : await this.adventure.resolvable(value);
    if (run !== this.resolveRuns || tools === null || source === null) {
      return;
    }
    try {
      const resolved = resolveAt(source.configuration, source.value, place, tools).map(result => asRecord(result.value));
      this.templateAxes.set({ x: resolved.some(item => item['x'] !== undefined), y: resolved.some(item => item['y'] !== undefined) });
    } catch {
      this.templateAxes.set(null);
    }
  }

  /** The queue mode needs a condition saved as an object (not always/never). */
  queueModeOffered(): boolean {
    const condition = this.condition();
    return condition !== null && condition.kind !== 'always' && condition.kind !== 'never' && condition.kind !== 'mobile';
  }

  addCondition(): void {
    const condition = Condition.of('variable');
    this.conditionIsNew.set(true);
    this.condition.set(condition);
    this.conditionChanged(condition);
  }

  removeCondition(): void {
    this.condition.set(null);
    this.fruit().conditions = null;
    this.changed.emit();
  }

  /** Writes the condition to the item while it is valid; an incomplete one keeps the item's last valid condition. */
  conditionChanged(condition: Condition): void {
    if (!condition.invalid) {
      this.fruit().conditions = condition.clone();
      this.changed.emit();
    }
  }

  failStrategiesChanged(list: FailStrategyList): void {
    this.fruit().fail ??= list;
    this.changed.emit();
  }

  /** The id prefix of the editor of the template at `index` (the first keeps the ids it had with a single template). */
  baseKey(index: number): string {
    return `item_${this.fruit().id}_base${index === 0 ? '' : '_' + index}`;
  }

  /** Adds a template, applied after the others. */
  addBase(key: string): void {
    const option = this.freeArchetypes().find(o => optionKey(o) === key);
    if (option !== undefined) {
      this.addOption(option);
    }
  }

  /** Adds a template, one of the list or one found by the public search, unless the item already uses it. */
  addOption(option: TemplateOption): void {
    const use = TemplateUse.fromConfiguration(referenceTo(option));
    if (use !== null && !this.bases().some(base => base.name === use.name && base.source === use.source)) {
      this.fruit().bases.push(use);
      this.edited();
    }
  }

  removeBase(index: number): void {
    this.fruit().bases.splice(index, 1);
    this.edited();
  }

  /** Moves a template earlier (-1) or later (1) in the order they are applied. */
  moveBase(index: number, delta: number): void {
    const bases = this.fruit().bases;
    const target = index + delta;
    if (target >= 0 && target < bases.length) {
      [bases[index], bases[target]] = [bases[target], bases[index]];
      this.edited();
    }
  }

  baseChanged(): void {
    this.edited();
  }

  /** Empty or 1: a single item. Anything but a whole number from 1 is not accepted: the input shows the current value again. */
  setRepeat(input: HTMLInputElement): void {
    const fruit = this.fruit();
    const value = Number(input.value);
    if (input.value.trim() !== '' && !(Number.isInteger(value) && value >= 1)) {
      input.value = String(fruit.repeat ?? '');
      return;
    }
    fruit.repeat = value > 1 ? value : null;
    this.edited();
  }

  /** Sets x or y from the position field: a cell (a number, variable or calculation), a range or a template use. */
  setAxis(axis: 'x' | 'y', value: unknown): void {
    const fruit = this.fruit();
    delete fruit.templated[axis];
    const point = num(value);
    const kept = isTemplateUse(value) || isEditableExpression(value);
    let range: MapRange | null = null;
    if (!kept && value !== null && typeof value === 'object') {
      range = new MapRange();
      range.loadConfiguration(value);
    }
    if (axis === 'x') {
      fruit.jPoint = point;
      fruit.jRange = range;
      fruit.resolvedJ = null;
    } else {
      fruit.iPoint = point;
      fruit.iRange = range;
      fruit.resolvedI = null;
    }
    if (kept) {
      fruit.templated[axis] = structuredClone(value);
    }
    this.edited();
  }

  private edited(): void {
    this.revision.update(n => n + 1);
    this.changed.emit();
  }
}
