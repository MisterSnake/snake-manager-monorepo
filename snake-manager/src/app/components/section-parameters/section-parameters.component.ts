import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Observable, Subject } from 'rxjs';
import { eSelectButton } from 'src/app/enums/eSelectButton';
import { AdventureGlobalParameters } from 'src/app/models/adventureGlobalParameters';
import { Dimensions } from 'src/app/models/dimensions';
import { EnemyDefinitions } from 'src/app/models/enemyDefinitions';
import { MapParameters } from 'src/app/models/mapParameters';
import { NumericValidationParameters } from 'src/app/models/numericValidationParameters';
import { Quantity } from 'src/app/models/quantity';
import { SectionParameters } from 'src/app/models/sectionParameters';
import { BoardComponent, BoardControls } from '../board/board.component';
import { EnemyQuantitiesComponent, EnemyQuantitiesControls } from '../enemy-quantities/enemy-quantities.component';
import { NumberValidationMessagesComponent } from '../number-validation-messages/number-validation-messages.component';
import { OnDieControls, OnDieParametersComponent } from '../on-die-parameters/on-die-parameters.component';
import { RangeControls, RangeDetailsComponent } from '../range-details/range-details.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';

/** Where a section lives: the adventure's global sections, or a map's sections. */
export type SectionScope = 'global' | 'map';

/** An optional whole number edited with a switch and a slider. */
export interface NumberField {
  /** The JSON key, also used in element ids. */
  key: string;
  label: string;
  min: number;
  max: number;
  /** The value a newly switched-on field starts with. */
  defaultValue: number;
  /** The scopes where the game reads it (spec `game-parameters`). */
  scopes: readonly SectionScope[];
  read(section: SectionParameters): number | null;
  write(section: SectionParameters, value: number | null): void;
  /** The raw template use behind the value, if any: the field is then shown read-only. */
  template(section: SectionParameters): unknown;
}

const asGlobal = (section: SectionParameters) => section instanceof AdventureGlobalParameters ? section : null;

export const NUMBER_FIELDS: readonly NumberField[] = [
  {
    key: 'finish_game_when', label: 'Maps to complete', min: 1, max: 100, defaultValue: 20, scopes: ['global'],
    read: section => asGlobal(section)?.winAt ?? null,
    write: (section, value) => { const global = asGlobal(section); if (global !== null) { global.winAt = value; } },
    template: section => asGlobal(section)?.winAtTemplate
  },
  {
    key: 'difficulty', label: 'Difficulty', min: 1, max: 3, defaultValue: 1, scopes: ['global'],
    read: section => asGlobal(section)?.difficulty ?? null,
    write: (section, value) => { const global = asGlobal(section); if (global !== null) { global.difficulty = value; } },
    template: section => section.templated['difficulty']
  },
  {
    key: 'game_speed', label: 'Game speed', min: 1, max: 30, defaultValue: 20, scopes: ['global', 'map'],
    read: section => section.gameSpeed,
    write: (section, value) => { section.gameSpeed = value; },
    template: section => section.templated['game_speed']
  }
];

export interface NumberFieldControls {
  define: FormControl<boolean>;
  value: FormControl<number>;
}

export interface DimensionsControls {
  inputDimensionX: FormControl<number | null>;
  inputDimensionY: FormControl<number | null>;
}

/** The controls of one section, added as `section` to the group the parent passes. */
export interface SectionControls {
  numbers: FormGroup<Record<string, FormGroup<NumberFieldControls>>>;
  defineDimensions: FormControl<boolean>;
  dimensions: FormGroup<DimensionsControls>;
  defineFruitRequired: FormControl<boolean>;
  defineSimultaneousFruit: FormControl<boolean>;
  fruitRequiredGroup: FormGroup<RangeControls>;
  simultaneousFruitGroup: FormGroup<RangeControls>;
  enemyQuantities: FormGroup<EnemyQuantitiesControls>;
  onDie: FormGroup<OnDieControls>;
  board: FormGroup<BoardControls>;
}

/** The group a parent passes: this component adds its own controls to it. */
export interface SectionHostControls {
  section?: FormGroup<SectionControls>;
}

/**
 * The parameters of one section, global or per map, each field offered only at the scopes where the game reads it.
 * Saves into the model when `events` emits true and reloads from it when it emits false.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, BoardComponent, EnemyQuantitiesComponent, NumberValidationMessagesComponent, OnDieParametersComponent,
    RangeDetailsComponent, TemplatedBadgeComponent],
  selector: 'app-section-parameters',
  templateUrl: './section-parameters.component.html'
})
export class SectionParametersComponent {
  private readonly builder = inject(NonNullableFormBuilder);

  readonly section = input.required<SectionParameters>();
  readonly scope = input.required<SectionScope>();
  readonly key = input.required<string>();
  readonly hostGroup = input.required<FormGroup<SectionHostControls>>();
  /** True saves into the model, false reloads from it. */
  readonly events = input.required<Observable<boolean>>();

  readonly numberFields = computed(() => NUMBER_FIELDS.filter(field => field.scopes.includes(this.scope())));
  /** The map section, when this is one (the board is only offered per map). */
  readonly mapSection = computed(() => { const section = this.section(); return section instanceof MapParameters ? section : null; });
  readonly templated = computed(() => this.section().templated);
  /** The board keys that come from a template (or cannot be drawn without a wall grid). */
  readonly templatedBoard = computed(() => ['dimensions', 'walls', 'snake', 'fruit_list'].filter(key => key in this.templated()));

  readonly form: FormGroup<SectionControls> = this.builder.group<SectionControls>({
    numbers: this.builder.group<Record<string, FormGroup<NumberFieldControls>>>(Object.fromEntries(NUMBER_FIELDS.map(field => [
      field.key,
      this.builder.group<NumberFieldControls>({ define: this.builder.control(false), value: this.builder.control(field.defaultValue) })
    ]))),
    defineDimensions: this.builder.control(false),
    dimensions: this.builder.group<DimensionsControls>({
      inputDimensionX: this.builder.control<number | null>(20, this.dimensionXValidations().getReactiveFormValidators()),
      inputDimensionY: this.builder.control<number | null>(20, this.dimensionYValidations().getReactiveFormValidators())
    }),
    defineFruitRequired: this.builder.control(false),
    defineSimultaneousFruit: this.builder.control(false),
    fruitRequiredGroup: this.builder.group<RangeControls>({}),
    simultaneousFruitGroup: this.builder.group<RangeControls>({}),
    enemyQuantities: this.builder.group<EnemyQuantitiesControls>({}),
    onDie: this.builder.group<OnDieControls>({}),
    board: this.builder.group<BoardControls>({})
  });

  // Mirrors of the switches, so the template reacts to them also when they change from code.
  readonly numberDefined = signal<Record<string, boolean>>({});
  readonly defineDimensions = signal(false);
  readonly defineFruitRequired = signal(false);
  readonly defineSimultaneousFruit = signal(false);

  readonly dimensionValidations = [this.dimensionXValidations(), this.dimensionYValidations()];

  fruitButtonOptionList = [eSelectButton.Fixed, eSelectButton.Range, eSelectButton.Free];
  fruitDefaultOption = eSelectButton.Free;

  private readonly eventSave = new Subject<boolean>();
  private readonly eventSync = new Subject<boolean>();
  // Stable references for the template: asObservable() would create new ones on every check.
  readonly eventSave$ = this.eventSave.asObservable();
  readonly eventSync$ = this.eventSync.asObservable();

  // Created on first use, so the editors always have a model object to edit.
  get enemyDefinitions(): EnemyDefinitions {
    return this.section().enemyDefinitions ??= new EnemyDefinitions();
  }

  get fruitRequired(): Quantity {
    return this.section().fruitRequired ??= new Quantity();
  }

  get simultaneousFruit(): Quantity {
    return this.section().simultaneousFruit ??= new Quantity();
  }

  constructor() {
    effect(onCleanup => {
      const host = this.hostGroup();
      untracked(() => host.setControl('section', this.form));
      onCleanup(() => host.removeControl('section'));
    });
    // Reload the form whenever a different section is received.
    effect(() => {
      this.section();
      untracked(() => this.load());
    });
    effect(onCleanup => {
      const subscription = this.events().subscribe(save => untracked(() => save ? this.save() : this.cancel()));
      onCleanup(() => subscription.unsubscribe());
    });
  }

  numberGroup(field: NumberField): FormGroup<NumberFieldControls> {
    const group = this.form.controls.numbers.controls[field.key];
    if (group === undefined) {
      throw new Error(`no controls for ${field.key}`);
    }
    return group;
  }

  setNumberDefined(field: NumberField, defined: boolean): void {
    this.numberDefined.update(values => ({ ...values, [field.key]: defined }));
  }

  setDefineDimensions(defined: boolean): void {
    this.defineDimensions.set(defined);
    this.enableDimensions();
  }

  /** The size inputs only take part in validation while they are shown (global scope, switch on). */
  private enableDimensions(): void {
    const group = this.form.controls.dimensions;
    if (this.scope() === 'global' && this.defineDimensions()) {
      group.enable({ emitEvent: false });
    } else {
      group.disable({ emitEvent: false });
    }
  }

  syncEnemyQuantities(activate: boolean): void {
    this.eventSync.next(activate);
  }

  load(): void {
    const section = this.section();
    const defined: Record<string, boolean> = {};
    for (const field of NUMBER_FIELDS) {
      const value = field.read(section);
      defined[field.key] = value !== null;
      this.numberGroup(field).setValue({ define: value !== null, value: value ?? field.defaultValue });
    }
    this.numberDefined.set(defined);
    const dimensions = section.dimensions;
    this.form.controls.defineDimensions.setValue(dimensions !== null);
    this.defineDimensions.set(dimensions !== null);
    this.form.controls.dimensions.setValue({ inputDimensionX: dimensions?.x ?? 20, inputDimensionY: dimensions?.y ?? 20 });
    this.enableDimensions();
    this.form.controls.defineFruitRequired.setValue(section.fruitRequired !== null);
    this.defineFruitRequired.set(section.fruitRequired !== null);
    this.form.controls.defineSimultaneousFruit.setValue(section.simultaneousFruit !== null);
    this.defineSimultaneousFruit.set(section.simultaneousFruit !== null);
  }

  private save(): void {
    // the children write first: their objects are set to null below when their switch is off
    this.eventSave.next(true);
    const section = this.section();
    for (const field of this.numberFields()) {
      if (field.template(section) === undefined) {
        const { define, value } = this.numberGroup(field).getRawValue();
        field.write(section, define ? value : null);
      }
    }
    if (this.scope() === 'global' && section.dimensionsTemplate === undefined) {
      this.saveDimensions(section);
    }
    if (!this.defineFruitRequired()) {
      section.fruitRequired = null;
    }
    if (!this.defineSimultaneousFruit()) {
      section.simultaneousFruit = null;
    }
  }

  private cancel(): void {
    this.eventSave.next(false);
    this.load();
  }

  /** Edits the loaded object in place, so it keeps the keys the editor does not model. */
  private saveDimensions(section: SectionParameters): void {
    if (!this.defineDimensions()) {
      section.dimensions = null;
      return;
    }
    const { inputDimensionX, inputDimensionY } = this.form.controls.dimensions.getRawValue();
    const dimensions = section.dimensions ??= new Dimensions();
    dimensions.x = inputDimensionX;
    dimensions.y = inputDimensionY;
  }

  private dimensionXValidations(): NumericValidationParameters {
    return new NumericValidationParameters('Dimension X', 'inputDimensionX', 1, 20, 100);
  }

  private dimensionYValidations(): NumericValidationParameters {
    return new NumericValidationParameters('Dimension Y', 'inputDimensionY', 1, 15, 100);
  }
}
