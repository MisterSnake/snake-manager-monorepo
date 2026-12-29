import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { ItemLimit, ItemLimitMode } from 'src/app/models/itemLimit';
import { NumericValidationParameters } from 'src/app/models/numericValidationParameters';
import { SectionParameters } from 'src/app/models/sectionParameters';
import { NumberValidationMessagesComponent } from '../number-validation-messages/number-validation-messages.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { fieldMoment } from 'src/app/models/engineVariables';
import { NumericValueComponent } from '../numeric-value/numeric-value.component';
import { MenuArtComponent } from '../menu-art/menu-art.component';

export interface ItemLimitControls {
  define: FormControl<boolean>;
  mode: FormControl<ItemLimitMode>;
  maximum: FormControl<number | null>;
  useWeight: FormControl<boolean>;
}

/** The group a parent passes: this component adds its own controls to it. */
export interface ItemLimitHostControls {
  itemLimit?: FormGroup<ItemLimitControls>;
}

/** The modes offered, in order. */
export const ITEM_LIMIT_MODES: readonly { mode: ItemLimitMode; label: string }[] = [
  { mode: 'none', label: 'No limit' },
  { mode: 'automatic', label: 'As many as the fruit required' },
  { mode: 'maximum', label: 'Maximum' }
];

/**
 * `limit_item_quantity` of a section: how many items the game places on the map at most, and whether each item counts
 * its weight. Saves into the section when `events` emits true and reloads from it when it emits false.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MenuArtComponent, ReactiveFormsModule, NumberValidationMessagesComponent, TemplatedBadgeComponent, NumericValueComponent],
  selector: 'app-item-limit',
  templateUrl: './item-limit.component.html'
})
export class ItemLimitComponent {
  private readonly builder = inject(NonNullableFormBuilder);

  readonly key = input.required<string>();
  readonly section = input.required<SectionParameters>();
  readonly hostGroup = input.required<FormGroup<ItemLimitHostControls>>();
  /** True saves into the model, false reloads from it. */
  readonly events = input.required<Observable<boolean>>();

  readonly modes = ITEM_LIMIT_MODES;
  readonly maximumValidation = new NumericValidationParameters('Maximum items', 'maximum', 1, 1, 1000);

  readonly form: FormGroup<ItemLimitControls> = this.builder.group<ItemLimitControls>({
    define: this.builder.control(false),
    mode: this.builder.control<ItemLimitMode>('automatic'),
    maximum: this.builder.control<number | null>(10, this.maximumValidation.getReactiveFormValidators()),
    useWeight: this.builder.control(false)
  });

  // Mirrors of the controls the template branches on, so it reacts also when they change from code.
  readonly defined = signal(false);
  readonly mode = signal<ItemLimitMode>('automatic');

  /** The raw value when it holds a template use (or a form the editor does not read): shown read-only. */
  readonly template = computed(() => this.section().templated['limit_item_quantity']);

  readonly moment = fieldMoment('limit_item_quantity');
  /** The maximum's variable or calculation; undefined while it is a number. */
  readonly expression = signal<unknown>(undefined);
  /** Bumped on every load, so the value control drops what was half built. */
  readonly revision = signal(0);

  setExpression(value: unknown): void {
    this.expression.set(value ?? undefined);
    this.updateEnabled();
    this.form.markAsDirty();
  }

  constructor() {
    effect(onCleanup => {
      const host = this.hostGroup();
      untracked(() => host.setControl('itemLimit', this.form));
      onCleanup(() => host.removeControl('itemLimit'));
    });
    effect(() => {
      this.section();
      untracked(() => this.load());
    });
    effect(onCleanup => {
      const subscription = this.events().subscribe(save => untracked(() => save ? this.save() : this.load()));
      onCleanup(() => subscription.unsubscribe());
    });
  }

  setDefined(defined: boolean): void {
    this.defined.set(defined);
    this.updateEnabled();
  }

  setMode(mode: ItemLimitMode): void {
    this.mode.set(mode);
    this.updateEnabled();
  }

  load(): void {
    const limit = this.section().itemLimit;
    this.expression.set(limit?.maximumKept);
    this.revision.update(n => n + 1);
    this.form.setValue({
      define: limit !== null,
      mode: limit?.mode ?? 'automatic',
      maximum: limit?.maximum ?? 10,
      useWeight: limit?.useWeight ?? false
    });
    this.defined.set(limit !== null);
    this.mode.set(limit?.mode ?? 'automatic');
    this.updateEnabled();
  }

  private save(): void {
    const section = this.section();
    if (this.template() !== undefined) {
      return;
    }
    if (!this.defined()) {
      section.itemLimit = null;
      return;
    }
    const { mode, maximum, useWeight } = this.form.getRawValue();
    // the loaded object is edited, not replaced, so it keeps the keys the editor does not model and its form
    const limit = section.itemLimit ??= new ItemLimit();
    limit.mode = mode;
    if (mode === 'maximum') {
      limit.maximumKept = structuredClone(this.expression());
      if (this.expression() === undefined && maximum !== null) {
        limit.maximum = maximum;
      }
    }
    limit.useWeight = mode !== 'none' && useWeight;
  }

  /** The maximum only takes part in validation while it is shown; weight means nothing without a limit. */
  private updateEnabled(): void {
    const { maximum, useWeight } = this.form.controls;
    if (this.defined() && this.mode() === 'maximum' && this.expression() === undefined) {
      maximum.enable({ emitEvent: false });
    } else {
      maximum.disable({ emitEvent: false });
    }
    if (this.mode() === 'none') {
      useWeight.disable({ emitEvent: false });
    } else {
      useWeight.enable({ emitEvent: false });
    }
  }
}
