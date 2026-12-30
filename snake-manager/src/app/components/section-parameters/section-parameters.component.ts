import { ChangeDetectionStrategy, Component, computed, effect, forwardRef, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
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
import { ItemLimitComponent, ItemLimitHostControls } from '../item-limit/item-limit.component';
import { FailStrategyListComponent } from '../fail-strategy-list/fail-strategy-list.component';
import { FailStrategyList, inheritStrategies } from 'src/app/models/failStrategy';
import { ActionList, MapEvent } from 'src/app/models/action';
import { OnDieParameters } from 'src/app/models/onDieParameters';
import { ActionListComponent, DefaultRepeat, VariableSuggestion } from '../action-list/action-list.component';
import { AdventureContext, SectionDraft } from 'src/app/variables/adventure-context';
import { ConfigurationProblem, SectionDevice, sectionPath } from 'src/app/engine/configuration-check';
import { SectionCommand, SectionContext, SectionFallback } from './section-context';
import { InnerTemplateScope } from '../template-definition-editor/inner-template-scope';
import { NumberValidationMessagesComponent } from '../number-validation-messages/number-validation-messages.component';
import { OnDieControls, OnDieParametersComponent } from '../on-die-parameters/on-die-parameters.component';
import { RangeControls, RangeDetailsComponent } from '../range-details/range-details.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { TemplateLibraryComponent } from '../template-library/template-library.component';
import { TemplateUseEditorComponent } from '../template-use-editor/template-use-editor.component';
import { TemplateDefinition, TemplateLibrary } from 'src/app/models/templateLibrary';
import { TemplateUse, editableUse, referenceTo } from 'src/app/models/templateUse';
import { TemplateOption, TemplateRename, publicTemplateOptions, userTemplateOptions, visibleTemplates } from 'src/app/variables/template-registry';
import { PublicTemplateService } from 'src/app/services/public-template.service';
import { publicTemplateLabel } from 'src/app/models/publicTemplate';
import { PublicTemplateSearchComponent } from '../public-template-search/public-template-search.component';
import { PublicTemplateAlertsComponent } from '../public-template-alerts/public-template-alerts.component';
import { BaseColorComponent, DEFAULT_BASE_COLOR, SectionColor } from '../base-color/base-color.component';
import { fromHex } from '../base-color/hex';
import type { EstilosGraficos } from 'src/app/engine/snake-engine';
import { EngineLoaderService } from 'src/app/engine/engine-loader.service';
import { plainColor, usesColorSource } from 'src/app/models/colorFormula';
import { defaultGraphicSettings } from 'src/app/models/defaultGraphic';
import { injectGraphicVariables } from '../graphic-view/graphic-variables';
import { GraphicStylesComponent } from '../graphic-styles/graphic-styles.component';
import { SHARED_STYLE_GROUPS, inheritedStyle, stylesInEffect } from 'src/app/models/graphicStyles';
import { InheritedGraphics, SectionGraphics, boardGraphics, inheritedGraphic, namedGraphic } from 'src/app/models/sectionGraphics';
import { AnimatedWallsNoticeComponent } from '../section-graphics/animated-walls-notice.component';
import { GraphicEditing } from '../graphic-slot/graphic-editing';
import { SectionGraphicsComponent } from '../section-graphics/section-graphics.component';
import { ALL_ZERO, APPEARANCE_KEYS, blockedAppearance } from 'src/app/models/appearance';
import { GenerationKey } from 'src/app/models/generationSettings';
import { JsonObject, asRecord, containsTemplateUse, isEditableExpression, num } from 'src/app/utils';
import { fieldMoment } from 'src/app/models/engineVariables';
import { NumericValueComponent } from '../numeric-value/numeric-value.component';
import { UserTemplateService } from 'src/app/services/user-template.service';
import { MenuArtComponent } from '../menu-art/menu-art.component';

/** The lists a section can base on a template as a whole. */
const LIST_KEYS = ['default_strategy_item_fail', 'on_start', 'on_finish', 'on_die'] as const;
type ListKey = typeof LIST_KEYS[number];

/** Where a section lives: the adventure's global sections, or a map's sections. */
export type SectionScope = 'global' | 'map';

/** The map events and what an action's repeat means when it is left unset in each. */
export type EventKey = 'on_start' | 'on_finish' | 'on_die';
export const MAP_EVENTS: readonly { key: EventKey; label: string; defaultRepeat: DefaultRepeat }[] = [
  { key: 'on_start', label: 'When the map starts', defaultRepeat: 'once' },
  { key: 'on_finish', label: 'When the map is cleared', defaultRepeat: 'always' },
  { key: 'on_die', label: 'When a life is lost', defaultRepeat: 'always' }
];

/** The parts of the "Automatic Map Generation" card, in order. */
export const GENERATION_PARTS = ['Difficulty', 'Starting amounts', 'Estimated difficulty', 'Appearance'] as const;
export type GenerationPart = typeof GENERATION_PARTS[number];

export interface SliderMark {
  value: number;
  /** The difficulty level whose value it is; without one, the game's default. */
  level?: number;
  /** More to say about the default, after its value. */
  note?: string;
}

/** The game's defaults that depend on the context (from the engine's configuration guide). */
const DESKTOP_SPEED = 21;
const MOBILE_SPEED = 20;
const DEFAULT_MAPS = 20;

/** An optional whole number edited with a switch and a slider or a number input. */
export interface NumberField {
  /** True for a field that only takes a number: no variable or calculation is offered. */
  numberOnly?: boolean;
  /** The JSON key (with `_` for a nested one, such as `snake_size`), also used in element ids. */
  key: string;
  label: string;
  min: number;
  /** Null: no upper limit. */
  max: number | null;
  /** Shown in the "Automatic Map Generation" card, in that part of it, or (`Graphics`) in the "Map graphics" card. */
  part?: GenerationPart | 'Graphics';
  /** A number input instead of a slider. */
  control?: 'number';
  unit?: '%';
  /** The end of the slider of a field without an upper limit; a larger saved value stretches it. */
  sliderMax?: number;
  step?: number;
  /** Values marked under the slider: those of the difficulty levels, or the game's own. */
  marks?: readonly SliderMark[];
  /** The value a newly switched-on field starts with. */
  defaultValue: number;
  /** Replaces `defaultValue` with what the game would use at the difficulty in effect. */
  fromDifficulty?: (difficulty: number) => number;
  /** The scopes where the game reads it (spec `game-parameters`). */
  scopes: readonly SectionScope[];
  read(section: SectionParameters): number | null;
  write(section: SectionParameters, value: number | null): void;
  /** The value kept raw behind the field, if any: a variable or calculation, edited here, or a template use. */
  template(section: SectionParameters): unknown;
}

const asGlobal = (section: SectionParameters) => section instanceof AdventureGlobalParameters ? section : null;

const BOTH: readonly SectionScope[] = ['global', 'map'];

function generationField(part: GenerationPart | 'Graphics', key: GenerationKey, label: string, limits: Pick<NumberField, 'min' | 'max' | 'defaultValue'>,
  options: Partial<Pick<NumberField, 'control' | 'unit' | 'scopes' | 'fromDifficulty'>> = {}): NumberField {
  return {
    key, label, part, scopes: BOTH, ...(part === 'Graphics' ? {} : { numberOnly: true }), ...limits, ...options,
    read: section => section.generation[key] ?? null,
    write: (section, value) => { if (value === null) { delete section.generation[key]; } else { section.generation[key] = value; } },
    template: section => section.templated[key]
  };
}

const percentage = (part: GenerationPart, key: GenerationKey, label: string, min: number, max: number, defaultValue: number) =>
  generationField(part, key, label, { min, max, defaultValue }, { unit: '%' });
/** How much the game counts something towards the difficulty: its own value (100 %) is marked. */
const estimated = (key: GenerationKey, label: string): NumberField =>
  ({ ...percentage('Estimated difficulty', key, label, 50, 200, 100), marks: [{ value: 100 }] });
/** How often something is drawn: the game's own value (100 %) is marked. */
const appearance = (key: GenerationKey, label: string): NumberField =>
  ({ ...percentage('Appearance', key, label, 0, 200, 100), marks: [{ value: 100 }] });
const amount = (key: GenerationKey, label: string, min: number, max: number, defaultValue: number) =>
  generationField('Starting amounts', key, label, { min, max, defaultValue }, { control: 'number' });
/** A global difficulty index: a slider that starts at, and marks, what the game uses at each difficulty level. */
function globalIndex(key: GenerationKey, label: string, sliderMax: number, step: number, fromDifficulty: (difficulty: number) => number): NumberField {
  return {
    ...generationField('Difficulty', key, label, { min: 0, max: null, defaultValue: fromDifficulty(1) }, { scopes: ['global'], fromDifficulty }),
    sliderMax, step, marks: [1, 2, 3].map(level => ({ value: fromDifficulty(level), level }))
  };
}

/** The variation of a background with its own colour where the engine does not tell the one it has. */
const DEFAULT_BACKGROUND_VARIATION = 12;
/** How far each patch of the background's sample is from the colour, per channel, as a share of the variation. */
const SAMPLE_PATCHES = [
  [0, 0, 0], [0.8, -0.3, 0.5], [-0.6, 0.7, -0.2], [0.3, 0.9, -0.8], [-0.9, -0.4, 0.6], [0.5, 0.2, 1], [1, -0.7, -0.5], [-0.2, -1, 0.3],
  [0.6, 0.5, -1], [-1, 0.1, 0.8], [0.1, -0.6, -0.4], [0.9, 0.8, 0.2], [-0.5, 1, 0.4], [0.4, -0.8, 0.9], [-0.8, 0.3, -0.7], [0.2, -0.2, 0.7]
] as const;

/** The map generation and graphics settings, in the order they are shown. */
const GENERATION_FIELDS: readonly NumberField[] = [
  globalIndex('base_difficulty_index', 'Base difficulty index', 2500, 50, difficulty => (difficulty - 1) * 1000),
  // the one setting of the card that also takes a calculation
  { ...globalIndex('difficulty_increase_per_level_index', 'Difficulty increase per level', 600, 10, difficulty => 300 + 100 * (difficulty - 1)), numberOnly: false },
  { ...generationField('Difficulty', 'difficulty_index', 'Difficulty index', { min: 0, max: null, defaultValue: 1000 }, { scopes: ['map'] }), sliderMax: 10000, step: 10 },
  { ...percentage('Starting amounts', 'minimum_wall_percentage', 'Minimum of walls', 0, 60, 6), marks: [{ value: 6 }] },
  amount('minimum_fruit_required', 'Minimum of fruits', 1, 20, 5),
  amount('minimum_normal_enemy_required', 'Minimum of normal enemies', 0, 15, 3),
  amount('minimum_random_enemy_required', 'Minimum of random enemies', 0, 15, 0),
  estimated('wall_estimated_difficulty', 'Walls'),
  estimated('normal_enemy_estimated_difficulty', 'Normal enemies'),
  estimated('random_enemy_estimated_difficulty', 'Random enemies'),
  estimated('fruit_capture_estimated_difficulty', 'Catching fruit'),
  estimated('simultaneous_fruit_estimated_difficulty_decrease', 'Decrease per simultaneous fruit'),
  appearance('walls_appearance_probability', 'Walls'),
  appearance('normal_enemy_appearance_probability', 'Normal enemies'),
  appearance('random_enemy_appearance_probability', 'Random enemies'),
  appearance('necessary_fruit_appearance_probability', 'Required fruits'),
  generationField('Graphics', 'color_variation', 'Color variation', { min: 0, max: 255, defaultValue: 55 }),
  generationField('Graphics', 'background_color_variation', 'Background variation', { min: 0, max: 255, defaultValue: DEFAULT_BACKGROUND_VARIATION })
];

export const NUMBER_FIELDS: readonly NumberField[] = [
  {
    key: 'finish_game_when', numberOnly: true, label: 'Maps to complete', min: 1, max: 100, defaultValue: 20, scopes: ['global'],
    read: section => asGlobal(section)?.winAt ?? null,
    write: (section, value) => { const global = asGlobal(section); if (global !== null) { global.winAt = value; } },
    template: section => asGlobal(section)?.winAtTemplate
  },
  {
    // without it the game derives the lives from the difficulty
    key: 'lives', numberOnly: true, label: 'Lives', min: 1, max: 20, defaultValue: 5, scopes: ['global'],
    fromDifficulty: difficulty => Math.max(1, 6 - difficulty),
    read: section => asGlobal(section)?.lives ?? null,
    write: (section, value) => { const global = asGlobal(section); if (global !== null) { global.lives = value; } },
    template: section => section.templated['lives']
  },
  {
    key: 'game_speed', label: 'Game speed', min: 1, max: 30, defaultValue: 21, scopes: ['global', 'map'],
    read: section => section.gameSpeed,
    write: (section, value) => { section.gameSpeed = value; },
    template: section => section.templated['game_speed']
  },
  {
    // `snake.size`: the game ignores it where a snake is drawn on the board (see `drawnSnake`)
    key: 'snake_size', label: 'Snake size', min: 1, max: 10, defaultValue: 3, marks: [{ value: 3 }], scopes: ['global', 'map'],
    read: section => section.snakeSize,
    write: (section, value) => { section.snakeSize = value; },
    template: section => section.snakeSizeTemplate
  },
  {
    key: 'difficulty', numberOnly: true, label: 'Difficulty', min: 1, max: 3, defaultValue: 1, marks: [{ value: 1 }], scopes: ['global'],
    read: section => asGlobal(section)?.difficulty ?? null,
    write: (section, value) => { const global = asGlobal(section); if (global !== null) { global.difficulty = value; } },
    template: section => section.templated['difficulty']
  },
  ...GENERATION_FIELDS
];

/** What a number input accepts: a whole number in the field's range. */
function wholeNumber(field: NumberField): ValidatorFn {
  return control => {
    const value: unknown = control.value;
    if (typeof value !== 'number' || !Number.isInteger(value)) {
      return { wholeNumber: 'Enter a whole number' };
    }
    if (value < field.min) {
      return { wholeNumber: `The minimum is ${field.min}` };
    }
    return field.max !== null && value > field.max ? { wholeNumber: `The maximum is ${field.max}` } : null;
  };
}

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
  itemLimit: FormGroup<ItemLimitHostControls>;
  enemyQuantities: FormGroup<EnemyQuantitiesControls>;
  onDie: FormGroup<OnDieControls>;
  board: FormGroup<BoardControls>;
  /** These two hold no value, and are never saved: they only say that something was edited. The first, outside the form controls. */
  edited: FormControl<null>;
  /** The second, by the open adjustment of a graphic (GraphicEditing). */
  graphicAdjustment: FormControl<null>;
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
  imports: [MenuArtComponent, ReactiveFormsModule, ActionListComponent, AnimatedWallsNoticeComponent, GraphicStylesComponent, SectionGraphicsComponent, BoardComponent, EnemyQuantitiesComponent, FailStrategyListComponent, ItemLimitComponent, NumberValidationMessagesComponent,
    OnDieParametersComponent, RangeDetailsComponent, TemplatedBadgeComponent, NumericValueComponent, BaseColorComponent, NgTemplateOutlet, forwardRef(() => TemplateLibraryComponent), TemplateUseEditorComponent, PublicTemplateSearchComponent, PublicTemplateAlertsComponent],
  selector: 'app-section-parameters',
  templateUrl: './section-parameters.component.html',
  // one gap between the blocks, whether each is a card of this template or the root of a nested editor
  styles: [`
    .section-blocks > .card,
    .section-blocks > app-item-limit, .section-blocks > app-enemy-quantities, .section-blocks > app-board, .section-blocks > app-on-die-parameters
      { display: block; margin-bottom: .5rem; }
  `],
  providers: [SectionContext, GraphicEditing]
})
export class SectionParametersComponent {
  private readonly builder = inject(NonNullableFormBuilder);

  readonly section = input.required<SectionParameters>();
  readonly scope = input.required<SectionScope>();
  readonly key = input.required<string>();
  readonly hostGroup = input.required<FormGroup<SectionHostControls>>();
  readonly events = input.required<Observable<SectionCommand>>();
  /** The sections the game reads after this one, in order (for what applies while a value is unset here). */
  readonly fallbacks = input<readonly SectionFallback[]>([]);
  /** The map this section belongs to (its index in `custom_maps`); null for a global section. */
  readonly mapIndex = input<number | null>(null);
  /** Which of the level's sections it is. */
  readonly device = input<SectionDevice>('general');
  /** Edits a map-section template's body: no board, no templates and no profile of its own. */
  readonly templateBody = input(false);
  private readonly context = inject(SectionContext);
  private readonly graphicEditing = inject(GraphicEditing);
  private readonly adventure = inject(AdventureContext, { optional: true });
  private readonly engine = inject(EngineLoaderService);
  private readonly library = inject(UserTemplateService);
  private readonly publicTemplates = inject(PublicTemplateService);

  /** What the game would reject in this section (and in its templates), as last checked through the engine. */
  readonly problems = computed(() => {
    const section = sectionPath(this.scope() === 'map' ? this.mapIndex() : null, this.device());
    return (this.adventure?.problems() ?? []).filter(problem => problem.section === section);
  });
  /** The problems of the section's own `default_strategy_item_fail`, with paths inside it. */
  readonly failStrategyProblems = computed(() => this.problems()
    .filter(problem => problem.template === undefined && (problem.path === '/default_strategy_item_fail' || problem.path.startsWith('/default_strategy_item_fail/')))
    .map(problem => ({ path: problem.path.slice('/default_strategy_item_fail'.length), message: problem.message })));

  /** The problems to list: the appearance one is left out while the warning about the form's values says it. */
  listedProblems(): ConfigurationProblem[] {
    const problems = this.problems();
    return this.appearanceWarning() === null ? problems : problems.filter(problem => !problem.message.endsWith(ALL_ZERO));
  }

  /** A problem's place in words: `default_strategy_item_fail › 1 › margin`, or the template's name first. */
  problemPlace(problem: ConfigurationProblem): string {
    const place = problem.path.split('/').slice(1).join(' › ');
    return problem.template === undefined ? place || 'The section' : `Template "${problem.template}"${place ? ' › ' + place : ''}`;
  }

  /** Where the section is, for the templates it sees and the previews. */
  readonly place = computed(() => ({ mapIndex: this.scope() === 'map' ? this.mapIndex() : null, device: this.device() }));
  /** The library templates the section used when last saved. */
  private readonly storedDependencies = computed(() => this.adventure?.storedDependencies(this.place().mapIndex) ?? new Set<string>());
  /** The public templates it used then. */
  readonly storedPublic = computed(() => this.adventure?.storedDependencies(this.place().mapIndex, 'public') ?? new Set<string>());
  /** Inside a template's editor (a map-section template's body): offers its inner templates. */
  private readonly innerScope = inject(InnerTemplateScope, { optional: true });
  /**
   * The templates values in this section can use: the public ones it uses, the adventure's, as last saved, and the
   * user's library.
   */
  readonly templateOptions = computed(() => {
    const options = [
      ...publicTemplateOptions(this.publicTemplates.known(), this.storedPublic(),
        // with those just put in place of others
        [...this.context.pickedPublic(), ...this.adventure?.replaced().map(r => r.to) ?? []]),
      ...visibleTemplates(this.adventure?.templates() ?? [], this.place().mapIndex, this.place().device),
      ...userTemplateOptions(this.library.templates(), this.storedDependencies())
    ];
    // a map-section template's body: with the inner templates of the template being edited
    return this.innerScope?.offered(options) ?? options;
  });
  /** The disabled library templates the section uses. */
  readonly disabledTemplates = computed(() => this.library.templates()
    .filter(template => !template.enabled && this.storedDependencies().has(template._id)));
  /** The map-section templates a map section can be based on (a profile). */
  readonly profileOptions = computed(() => this.templateOptions().filter(option => option.kind === 'map_section'));

  /** A working copy of `define_templates`, written to the section on save. */
  readonly templates = signal(new TemplateLibrary());
  /** The names the working copy's templates were loaded with, to rename their uses on save. */
  private loadedNames = new Map<TemplateDefinition, string>();
  /** Whole lists based on a template (the section's strategies, each event's actions); null: edited here. */
  readonly listUses = signal<Record<ListKey, TemplateUse | null>>({ default_strategy_item_fail: null, on_start: null, on_finish: null, on_die: null });

  /** The list templates a whole list can be based on. */
  listOptions(key: ListKey): TemplateOption[] {
    return this.templateOptions().filter(option => option.kind === (key === 'default_strategy_item_fail' ? 'fail_strategy_list' : 'action_list'));
  }

  useListTemplate(key: ListKey, option: TemplateOption | undefined = this.listOptions(key)[0]): void {
    if (option !== undefined) {
      this.listUses.update(uses => ({ ...uses, [key]: TemplateUse.fromConfiguration(referenceTo(option)) }));
      this.markEdited();
    }
  }

  clearListTemplate(key: ListKey): void {
    this.listUses.update(uses => ({ ...uses, [key]: null }));
    this.markEdited();
  }

  /** The kept value behind a whole list, where the section holds it. */
  private listTemplate(key: ListKey): unknown {
    const section = this.section();
    switch (key) {
      case 'default_strategy_item_fail': return section.templated['default_strategy_item_fail'];
      case 'on_start': return section.onStart?.templatedActions;
      case 'on_finish': return section.onFinish?.templatedActions;
      case 'on_die': return section.onDieParameters?.templated['set_conditions'];
    }
  }

  /** Writes a whole list's template use, or drops the loaded one when the list is edited here again. */
  private saveListUses(section: SectionParameters): void {
    const uses = this.listUses();
    for (const key of LIST_KEYS) {
      const use = uses[key];
      const loaded = editableUse(this.listTemplate(key)) !== null;
      if (use === null && !loaded) {
        continue;
      }
      const value = use?.getSnakeParams();
      switch (key) {
        case 'default_strategy_item_fail':
          if (value === undefined) { delete section.templated['default_strategy_item_fail']; } else { section.templated['default_strategy_item_fail'] = value; section.failStrategies = null; }
          break;
        case 'on_start':
          (section.onStart ??= new MapEvent()).templatedActions = value;
          break;
        case 'on_finish':
          (section.onFinish ??= new MapEvent()).templatedActions = value;
          break;
        case 'on_die': {
          const onDie = section.onDieParameters ??= new OnDieParameters();
          if (value === undefined) { delete onDie.templated['set_conditions']; } else { onDie.templated['set_conditions'] = value; onDie.actions = null; }
          break;
        }
      }
    }
  }

  /** A working copy of the profile (`template`); null: not based on one. */
  readonly profile = signal<TemplateUse | null>(null);

  /** The variable names to suggest: the adventure's, with map variables only from this map. */
  readonly variableSuggestions = computed((): readonly VariableSuggestion[] =>
    (this.adventure?.registry().suggestions(this.mapIndex()) ?? [])
      .map(variable => ({ scope: variable.scope, name: variable.name, type: variable.type, conflict: variable.conflict })));

  readonly numberFields = computed(() => NUMBER_FIELDS.filter(field => field.scopes.includes(this.scope())));
  readonly mainFields = computed(() => this.numberFields().filter(field => field.part === undefined));
  readonly generationParts = computed(() => GENERATION_PARTS.map(part => ({ part, fields: this.numberFields().filter(field => field.part === part) })));

  /** The slider's end, stretched to hold a larger saved value. */
  maxOf(field: NumberField): number {
    return Math.max(field.sliderMax ?? field.max ?? 0, field.read(this.section()) ?? 0);
  }

  /**
   * What the game uses when the field is not set, where that depends on something else: the difficulty (lives), the
   * device (game speed), the adventure's maps (maps to complete) or the map's place (its difficulty index). The global indexes have their own marks.
   */
  private contextualDefault(field: NumberField): number | null {
    switch (field.key) {
      case 'lives': return field.fromDifficulty?.(this.difficultyInEffect()) ?? null;
      case 'game_speed': return this.device() === 'mobile' ? MOBILE_SPEED : DESKTOP_SPEED;
      case 'finish_game_when': {
        const maps = asRecord(this.adventure?.configuration() ?? {})['custom_maps'];
        return Array.isArray(maps) && maps.length > 0 ? Math.min(maps.length, field.max ?? maps.length) : DEFAULT_MAPS;
      }
      case 'difficulty_index': return this.mapDifficulty();
      default: return null;
    }
  }

  /** The difficulty of this map as the engine works it out, asked for only when a global value is not a plain number. */
  private readonly engineDifficulty = signal<number | null>(null);
  private difficultyRuns = 0;

  /** What the game gives this map without an index of its own: the global base plus the increase of each level before it. */
  private mapDifficulty(): number | null {
    const index = this.mapIndex();
    if (index === null || this.templateBody()) {
      return null;
    }
    const base = this.globalNumber('base_difficulty_index');
    const increase = this.globalNumber('difficulty_increase_per_level_index');
    return base === null || increase === null ? this.engineDifficulty() : Math.round(base + increase * index);
  }

  /** A global index as the game reads it, from its own setting or the difficulty level; null for a calculation or a template. */
  private globalNumber(key: 'base_difficulty_index' | 'difficulty_increase_per_level_index'): number | null {
    const sections = this.fallbacks().map(fallback => fallback.section).filter(section => section instanceof AdventureGlobalParameters);
    const first = (name: string): number | null | undefined => {
      const field = NUMBER_FIELDS.find(each => each.key === name);
      const section = sections.find(each => field?.template(each) !== undefined || (field?.read(each) ?? null) !== null);
      return section === undefined ? undefined : field?.template(section) !== undefined ? null : field?.read(section);
    };
    const own = first(key);
    if (own !== undefined) {
      return own;
    }
    return first('difficulty') === null ? null : NUMBER_FIELDS.find(each => each.key === key)?.fromDifficulty?.(this.difficultyInEffect()) ?? null;
  }

  private async askDifficulty(mapIndex: number | null, device: SectionDevice): Promise<void> {
    const run = ++this.difficultyRuns;
    this.engineDifficulty.set(null);
    if (mapIndex === null || this.templateBody()
      || (this.globalNumber('base_difficulty_index') !== null && this.globalNumber('difficulty_increase_per_level_index') !== null)) {
      return;
    }
    const variables = await this.adventure?.graphicVariables(mapIndex, device);
    const base = variables?.game_base_difficulty_index;
    const increase = variables?.game_difficulty_increase_per_level_index;
    if (run === this.difficultyRuns && base !== undefined && increase !== undefined) {
      this.engineDifficulty.set(Math.round(base + increase * mapIndex));
    }
  }

  /** The marks under a field's slider: the game's default, or what each difficulty level uses. */
  marksOf(field: NumberField): readonly SliderMark[] | null {
    const value = this.contextualDefault(field);
    if (value === null) {
      return field.marks ?? null;
    }
    if (field.sliderMax !== undefined && value > field.sliderMax) {
      return null;
    }
    const general = field.key === 'game_speed' && this.device() === 'general';
    return [general ? { value, note: ` on a computer, ${MOBILE_SPEED} on mobile` } : { value }];
  }

  /** Where a mark sits under a slider, allowing for the width of its 1rem thumb. */
  markPosition(field: NumberField, mark: number): string {
    const share = (mark - field.min) / (this.maxOf(field) - field.min);
    return `calc(${share * 100}% + ${0.5 - share}rem)`;
  }

  readonly backgroundVariation = NUMBER_FIELDS.find(field => field.key === 'background_color_variation')!;
  /** Those shown whatever the background has. */
  readonly graphicsFields = computed(() => this.numberFields().filter(field => field.part === 'Graphics' && field !== this.backgroundVariation));

  /** The kept values the author cleared, forgotten when the section is saved. */
  private readonly cleared = signal<ReadonlySet<string>>(new Set());
  /** A working copy of `base_color`. */
  readonly baseColor = signal<JsonObject | null>(null);
  /** A working copy of `background_base_color`. */
  readonly backgroundColor = signal<SectionColor | null>(null);
  /** Whether the section sets the background apart from the walls. */
  readonly separateBackground = computed(() => this.backgroundColor() !== null || this.templated()['background_base_color'] !== undefined
    || this.countSet([this.backgroundVariation]) > 0);
  /** Where the background's own colours come from while the section sets none; null: it has that of the map. */
  readonly inheritedBackground = computed((): string | null => {
    // the sections change in place when they are saved
    this.adventure?.configuration();
    const profile = asRecord(this.profileBody());
    return ['background_base_color', 'background_color_variation'].some(key => profile[key] !== undefined) ? "this section's profile"
      : this.fallbacks().find(({ section }) => section.separateBackground)?.source ?? null;
  });
  /** The colour and the variation the background has in the saved map: what its own ones start with. */
  readonly backgroundNow = signal<{ color: JsonObject; variation: number }>({ color: fromHex(DEFAULT_BASE_COLOR), variation: DEFAULT_BACKGROUND_VARIATION });
  private backgroundRuns = 0;

  /** The field's name; the walls' variation says so while the background has its own. */
  labelOf(field: NumberField): string {
    // the card around each one says of what
    return field.part === 'Graphics' ? 'Variation' : field.label;
  }

  /** Asks for `backgroundNow` again. Without an engine that knows it, the background starts at the base colour. */
  private async askBackground(): Promise<void> {
    const { mapIndex, device } = this.place();
    const variables = await this.adventure?.graphicVariables(mapIndex, device) ?? null;
    const base = [this.baseColor(), ...this.fallbacks().map(({ section }) => section.baseColor)].map(plainColor).find(color => color !== null);
    const color = asRecord(variables?.map_background_base_color ?? variables?.map_base_color ?? base ?? fromHex(DEFAULT_BASE_COLOR));
    const channel = (key: string) => Math.round(Math.min(255, Math.max(0, num(color[key]) ?? 0)));
    this.backgroundNow.set({
      color: { red: channel('red'), green: channel('green'), blue: channel('blue') },
      variation: Math.round(variables?.map_background_color_variation ?? DEFAULT_BACKGROUND_VARIATION)
    });
  }

  /** Gives the background its own colour and variation, those it has now, or leaves it without them. */
  async chooseBackground(separate: boolean): Promise<void> {
    const run = ++this.backgroundRuns;
    if (separate) {
      await this.askBackground();
      if (run !== this.backgroundRuns) {
        return;
      }
    }
    this.backgroundColor.set(separate ? this.backgroundNow().color : null);
    this.numberGroup(this.backgroundVariation).controls.define.setValue(separate);
    this.setNumberDefined(this.backgroundVariation, separate);
    if (!separate) {
      this.clearKept('background_base_color');
      this.clearKept('background_color_variation');
    }
    this.markEdited();
  }

  private readonly sampleVariables = injectGraphicVariables();

  /** The variation being edited, or the one of the saved map while it is not a plain number of this section. */
  private sampleVariation(field: NumberField | undefined, saved: number | undefined): number {
    const plain = field !== undefined && this.numberDefined()[field.key] && this.keptValue(field) === undefined && this.expressions()[field.key] === undefined;
    return (plain ? this.numberGroup(field).controls.value.value : saved) ?? 0;
  }

  /** Patches of a colour with its variation, as the game picks them; null while the colour is not known. */
  private patches(color: { red: number; green: number; blue: number } | null, variation: number): readonly string[] | null {
    if (color === null) {
      return null;
    }
    const channel = (key: 'red' | 'green' | 'blue', share: number) => Math.min(255, Math.max(0, Math.round(color[key] + share * variation)));
    return SAMPLE_PATCHES.map(([red, green, blue]) => `rgb(${channel('red', red)}, ${channel('green', green)}, ${channel('blue', blue)})`);
  }

  mapSample(): readonly string[] | null {
    const values = this.sampleVariables()?.values;
    return this.patches(plainColor(values?.map_base_color) ?? this.context.baseColor(), this.sampleVariation(this.graphicsFields()[0], values?.map_color_variation));
  }

  /** The background as the game draws it, also while it only has the map's colour; null once the saved one of its own is given up, until the game says it again. */
  backgroundSample(): readonly string[] | null {
    if (!this.separateBackground() && this.section().separateBackground) {
      return null;
    }
    const values = this.sampleVariables()?.values;
    return this.patches(plainColor(this.backgroundColor()) ?? this.context.backgroundColor() ?? plainColor(values?.map_background_base_color),
      this.sampleVariation(this.backgroundVariation, values?.map_background_color_variation));
  }

  setBackgroundColor(color: SectionColor | null): void {
    this.backgroundColor.set(color);
    this.markEdited();
  }

  /** A working copy of `appearance` (edited in place). */
  readonly graphics = signal(new SectionGraphics());
  /** Bumped on every edit of the working copy. */
  readonly graphicsEdits = signal(0);
  /** The graphics of the sections that count after this one, as the engine resolves them; null when it cannot. */
  private readonly resolvedGraphics = signal<readonly InheritedGraphics[] | null>(null);
  /** The styles in effect as last saved, with templates applied, where a template sets some of the section's; null: not asked for. */
  private readonly savedStyles = signal<JsonObject | null>(null);
  /** The body of the section's profile, as written; undefined without one. */
  private readonly profileBody = computed(() => {
    const profile = this.profile();
    return profile === null ? undefined : this.profileOptions()
      .find(option => option.name === profile.name && (option.source ?? null) === profile.source)?.content?.body;
  });
  /** The same as saved: this section's profile, then the sections read after it. */
  private readonly savedGraphics = computed((): readonly InheritedGraphics[] => {
    // the sections change in place when they are saved
    this.adventure?.configuration();
    const body = this.profileBody();
    return [
      ...(body === undefined ? [] : [{ source: "this section's profile", profile: true, graphics: new SectionGraphics(asRecord(asRecord(body)['appearance'])) }]),
      ...this.fallbacks().map(({ source, section }) => ({ source, graphics: section.graphics }))
    ];
  });
  /** Whether the section sets any graphic: those of its profile then count for nothing. */
  private readonly ownGraphics = computed(() => {
    this.graphicsEdits();
    return this.graphics().getSnakeParams() !== null || this.templated()['appearance'] !== undefined;
  });
  /** What applies where this section chooses no graphic; unknown in a template's body. */
  readonly inheritedGraphics = computed(() => this.applying(this.resolvedGraphics() ?? this.savedGraphics()));
  readonly copiedGraphics = computed(() => this.applying(this.savedGraphics()).map(({ graphics }) => graphics));

  private applying(list: readonly InheritedGraphics[]): readonly InheritedGraphics[] {
    return this.templateBody() ? [] : list.filter(({ profile }) => !(profile === true && this.ownGraphics()));
  }

  graphicsChanged(): void {
    this.graphicsEdits.update(n => n + 1);
    if (this.graphicEditing.adjusting) {
      // Cancel can still undo it, and with it the mark
      this.graphicEditing.adjustment.markAsDirty();
      this.form.updateValueAndValidity();
    } else {
      this.markEdited();
    }
  }

  /** The wall zone being marked on the board: a bar says so wherever the section is scrolled. */
  readonly zoneMarking = this.context.zoneMarking;

  /** Keeps the Save button away while a wall zone, here or in a template's body, changes nothing. */
  private readonly graphicsValidator: ValidatorFn = () =>
    this.graphics().incomplete || [...this.context.blockers].some(blocked => blocked()) ? { zones: true } : null;

  /** The map section, when this is one (the board is only offered per map). */
  readonly mapSection = computed(() => { const section = this.section(); return section instanceof MapParameters ? section : null; });
  /** The section's kept values, without the cleared ones. */
  readonly templated = computed(() => {
    const cleared = this.cleared();
    const templated = this.section().templated;
    return cleared.size === 0 ? templated : Object.fromEntries(Object.entries(templated).filter(([key]) => !cleared.has(key)));
  });

  /**
   * The kept value of a field that is shown read-only, unless it was cleared: a template use, or anything but a number
   * in a field that only takes numbers.
   */
  keptValue(field: NumberField): unknown {
    const kept = field.template(this.section());
    return this.cleared().has(field.key) || this.isEditable(field, kept) ? undefined : kept;
  }

  /** True for a kept value that the field edits: a variable or a calculation, where the field takes them. */
  private isEditable(field: NumberField, kept: unknown): boolean {
    return !field.numberOnly && isEditableExpression(kept);
  }

  /** The variables and calculations of the fields, by field key (`dimension_x` and `dimension_y` for the board). */
  readonly expressions = signal<Readonly<Record<string, unknown>>>({});
  /** Bumped on every load, so the value controls drop what was half built. */
  readonly formRevision = signal(0);
  readonly fieldMoment = fieldMoment;

  /** The template use behind the board dimensions, if any: they are then shown read-only. */
  readonly dimensionsKept = computed(() => {
    const kept = this.section().dimensionsTemplate;
    return kept !== undefined && (this.section().templated['dimensions'] !== undefined || containsTemplateUse(kept)) ? kept : undefined;
  });

  clearKept(field: string): void {
    this.cleared.update(keys => new Set([...keys, field]));
    this.markEdited();
  }

  /** A field's variable or calculation, or null when the author goes back to a number. */
  setExpression(field: NumberField, value: unknown): void {
    this.storeExpression(field.key, value);
    this.enableNumber(field, this.numberDefined()[field.key] === true);
    this.markEdited();
  }

  setDimensionExpression(axis: 'x' | 'y', value: unknown): void {
    this.storeExpression('dimension_' + axis, value);
    const control = axis === 'x' ? this.form.controls.dimensions.controls.inputDimensionX : this.form.controls.dimensions.controls.inputDimensionY;
    // a size loaded as a calculation has no number to go back to
    if (value === null && (control.value ?? 0) <= 0) {
      control.setValue(20);
    }
    this.enableDimensions();
    this.markEdited();
  }

  private storeExpression(key: string, value: unknown): void {
    this.expressions.update(all => {
      const next = { ...all };
      if (value === null) {
        delete next[key];
      } else {
        next[key] = value;
      }
      return next;
    });
  }

  /** What is made from the map's colour, and whether all the walls have a graphic or a colour of their own, chosen here or inherited. */
  readonly mapColorUses = computed(() => {
    this.graphicsEdits();
    // the sections change in place when they are saved
    this.adventure?.configuration();
    const from = (source: string | undefined) => source === undefined ? '' : `, from ${source}`;
    const own = this.graphics();
    const styles = own.styles;
    let walls = 'the walls';
    let note = 'All the walls can have their own color instead, in "Walls".';
    if (this.templated()['appearance'] !== undefined) {
      note = '';
    } else {
      const inheritedColor = styles.value('walls', 'color') === undefined ? inheritedStyle(styles, this.inheritedStyles(), 'walls', 'color') : null;
      const color = styles.value('walls', 'color') ?? inheritedColor?.value;
      const place = { entity: 'walls', role: 'entity' } as const;
      const slot = own.slot(place);
      const inherited = slot.isSet || own.keptDefaults !== undefined ? null : inheritedGraphic(own, this.inheritedGraphics(), place);
      const value = slot.isSet ? slot.getSnakeParams() : inherited?.value;
      const madeFromMap = usesColorSource(color, 'cell') || usesColorSource(color, 'map');
      if (value !== undefined && value !== null && defaultGraphicSettings(value) === null) {
        walls = color === undefined || madeFromMap ? "wall zones with the game's walls" : '';
        note = `All the walls have their own graphic${from(inherited?.source)}.`;
      } else if (color !== undefined) {
        walls = madeFromMap ? walls : '';
        note = madeFromMap ? `The walls make their own color from it${from(inheritedColor?.source)}, with the settings in "Walls".`
          : `All the walls have their own color${from(inheritedColor?.source)}.`;
      }
    }
    const background = this.backgroundInEffect();
    const uses = [walls, background === undefined || usesColorSource(background, 'map') ? 'the background' : ''].filter(use => use !== '');
    const graphics = "graphics that start from the map's color";
    return `Used by ${uses.length === 0 ? graphics : `${uses.join(', ')} and ${graphics}`}. ${note}`.trim();
  });

  /** The choice of a background without colours of its own. */
  sameBackgroundLabel(): string {
    const source = this.inheritedBackground();
    return source !== null ? `Inherited from ${source}` : "The map's color";
  }

  setBaseColor(color: SectionColor | null): void {
    if (typeof color !== 'string') {
      this.baseColor.set(color);
      this.markEdited();
    }
  }

  private colorRuns = 0;

  /** The background that counts with the colour being edited: its colour or formula, undefined for none (the game makes it from the map's), null for one only known as saved. */
  private backgroundInEffect(): SectionColor | null | undefined {
    if (this.backgroundColor() !== null) {
      return this.backgroundColor();
    }
    if (this.templated()['background_base_color'] !== undefined || asRecord(this.profileBody())['background_base_color'] !== undefined) {
      return null;
    }
    const inherited = this.fallbacks().find(({ section }) => section.backgroundColor !== null || section.isTemplated('background_base_color'));
    return inherited?.section.backgroundColor ?? (inherited === undefined ? undefined : null);
  }

  /** Gives the previews and the board the colours being edited, with their formulas calculated by the engine. Until it answers they keep the last ones. */
  private async publishColors(base: SectionColor | null, background: SectionColor | null | undefined, mapIndex: number | null, device: SectionDevice): Promise<void> {
    const run = ++this.colorRuns;
    const known = (color: SectionColor | null | undefined) => color === null || color === undefined || plainColor(color) !== null;
    if (known(base)) {
      this.context.baseColor.set(plainColor(base));
      if (known(background) && (background !== undefined || base === null)) {
        // nothing to calculate
        this.context.backgroundColor.set(plainColor(background));
        return;
      }
    }
    const [variables, tools] = await Promise.all([this.adventure?.graphicVariables(mapIndex, device) ?? null, this.engine.loadGraphicsTools()]);
    if (run !== this.colorRuns) {
      return;
    }
    const calculate = (color: SectionColor | null | undefined, values: object) => color === null || color === undefined ? null
      : plainColor(color) ?? tools?.resolverColor?.(color, { variables: values }) ?? null;
    const map = calculate(base, variables ?? {});
    const behind = background !== undefined ? calculate(background, { ...variables, ...(map !== null && { map_base_color: map }) })
      : map === null ? null : plainColor(tools?.variablesIniciales({ general_configurations: { general: { base_color: map } }, custom_maps: [{}] }, { mapa: 1, dispositivo: 'desktop' }).map_background_base_color);
    this.context.baseColor.set(map);
    this.context.backgroundColor.set(behind);
  }

  readonly generationOpen = signal(false);

  readonly graphicsOpen = signal(false);
  /** The group "Colours and styles", whose colours are of this form. */
  readonly stylesOpen = signal(false);
  /** A new list after each edit: the walls and the beveled blocks, edited apart, show each other's changes. */
  readonly inheritedStyles = computed(() => { this.graphicsEdits(); return this.inheritedGraphics().map(({ source, graphics }) => ({ source, styles: graphics.styles })); });

  /** The colours and the styles that are set, for the header of their group. */
  stylesSummary(): string {
    const styles = this.graphics().styles;
    const templated = this.templated();
    const names = [
      this.baseColor() !== null || templated['base_color'] !== undefined ? "Map's color" : null,
      ...this.graphicsFields().filter(field => this.countSet([field]) > 0).map(() => "Variation of the map's color"),
      this.backgroundColor() !== null || templated['background_base_color'] !== undefined ? 'Background color' : null,
      this.countSet([this.backgroundVariation]) > 0 ? this.backgroundVariation.label : null,
      ...(templated['appearance'] !== undefined ? [] : SHARED_STYLE_GROUPS.filter(({ key }) => styles.countOf(key) > 0).map(({ label }) => label)),
      templated['appearance'] === undefined && styles.whole !== undefined ? 'styles saved unchanged' : null
    ].filter(name => name !== null);
    return names.length === 0 ? 'None set' : names.join(', ');
  }

  /** How many generation settings are on, for the collapsed header. */
  generationSummary(): string {
    return this.setSummary(this.countSet(this.generationParts().flatMap(part => part.fields)));
  }

  /** How many graphic settings are on, for the collapsed header. */
  graphicsSummary(): string {
    const baseColor = this.baseColor() !== null || this.templated()['base_color'] !== undefined;
    const graphics = this.graphics().count + (this.templated()['appearance'] !== undefined ? 1 : 0);
    const background = this.countSet([this.backgroundVariation]) + (this.backgroundColor() !== null || this.templated()['background_base_color'] !== undefined ? 1 : 0);
    return this.setSummary(this.countSet(this.graphicsFields()) + (baseColor ? 1 : 0) + background + graphics);
  }

  /** True while the section sets a difficulty level that its own generation settings may no longer match. */
  difficultyOverridden(): boolean {
    const difficulty = this.numberFields().find(field => field.key === 'difficulty');
    return difficulty !== undefined && this.countSet([difficulty]) > 0 && this.countSet(this.generationParts().flatMap(part => part.fields)) > 0;
  }

  private countSet(fields: readonly NumberField[]): number {
    return fields.filter(field => this.keptValue(field) !== undefined || this.numberDefined()[field.key]).length;
  }

  private setSummary(count: number): string {
    return count === 0 ? 'None set: the game decides' : `${count} set`;
  }

  /**
   * Why the section cannot be saved: the maps and devices its appearance percentages, as being edited, would leave at 0
   * with what the other sections hold as last saved. A method: the form's values are not signals.
   */
  appearanceWarning(): string | null {
    if (this.templateBody()) {
      return null;
    }
    const edited: JsonObject = this.profile() === null ? {} : { template: this.profile()?.name };
    if (this.templated()['template'] !== undefined) {
      edited['template'] = this.templated()['template'];
    }
    for (const field of this.numberFields().filter(f => (APPEARANCE_KEYS as readonly string[]).includes(f.key))) {
      const kept = this.keptValue(field);
      const { define, value } = this.numberGroup(field).getRawValue();
      if (kept !== undefined || define) {
        edited[field.key] = kept ?? this.expressions()[field.key] ?? value;
      }
    }
    const blocked = blockedAppearance(this.adventure?.configuration() ?? {}, this.place(), edited);
    if (blocked.length === 0) {
      return null;
    }
    const devices = new Map<number | null, string[]>();
    blocked.forEach(({ mapIndex, device }) => devices.set(mapIndex, [...devices.get(mapIndex) ?? [], device]));
    const places = [...devices].map(([map, list]) => `${map === null ? 'the general configuration' : `map ${map + 1}`} (${list.join(' and ')})`);
    return `Cannot save: in ${places.join(', ')}, ${ALL_ZERO}`;
  }

  /** Keeps the Save button away while the section cannot be saved. */
  private readonly appearanceValidator: ValidatorFn = () => this.appearanceWarning() === null ? null : { appearance: true };

  /** The length of the snake on this section's board, as being edited (0 for none). */
  readonly boardSnakeLength = linkedSignal(() => this.mapSection()?.walls?.snake.length ?? 0);
  /**
   * The snake the game starts this map with, when one is drawn: on this section's board, or else (as last saved) on the
   * board of a map section the game reads after it. The game then starts the snake exactly as drawn and ignores
   * `snake.size`, so the size field shows the drawn length instead.
   */
  readonly drawnSnake = computed((): { length: number; where: string } | null => {
    if (this.scope() !== 'map' || this.templateBody()) {
      return null;
    }
    const own = this.boardSnakeLength();
    if (own > 0) {
      return { length: own, where: 'on the board' };
    }
    for (const fallback of this.fallbacks()) {
      const length = fallback.section instanceof MapParameters ? fallback.section.walls?.snake.length ?? 0 : 0;
      if (length > 0) {
        return { length, where: `in ${fallback.source}` };
      }
    }
    return null;
  });
  /** The board keys that come from a template (or cannot be drawn without a wall grid). */
  readonly templatedBoard = computed(() => ['dimensions', 'walls', 'snake', 'fruit_list'].filter(key => key in this.templated()));

  readonly form: FormGroup<SectionControls> = this.builder.group<SectionControls>({
    numbers: this.builder.group<Record<string, FormGroup<NumberFieldControls>>>(Object.fromEntries(NUMBER_FIELDS.map(field => [
      field.key,
      this.builder.group<NumberFieldControls>({
        define: this.builder.control(false),
        value: this.builder.control(field.defaultValue, field.control === 'number' ? [wholeNumber(field)] : [])
      })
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
    itemLimit: this.builder.group<ItemLimitHostControls>({}),
    enemyQuantities: this.builder.group<EnemyQuantitiesControls>({}),
    onDie: this.builder.group<OnDieControls>({}),
    board: this.builder.group<BoardControls>({}),
    edited: this.builder.control(null),
    graphicAdjustment: this.graphicEditing.adjustment
  });

  // Mirrors of the switches, so the template reacts to them also when they change from code.
  readonly numberDefined = signal<Record<string, boolean>>({});
  readonly defineDimensions = signal(false);
  readonly defineFruitRequired = signal(false);
  readonly defineSimultaneousFruit = signal(false);

  readonly dimensionValidations = [this.dimensionXValidations(), this.dimensionYValidations()];

  /** The events offered; a whole `on_die` set by a template is shown by the on-die card instead. */
  readonly mapEvents = computed(() => MAP_EVENTS.filter(event => event.key !== 'on_die' || this.templated()['on_die'] === undefined));
  /** Working copies of each event's actions, written to the section on save. */
  readonly eventActions = signal<Record<EventKey, ActionList>>({ on_start: new ActionList(), on_finish: new ActionList(), on_die: new ActionList() });

  /** A working copy of `default_strategy_item_fail`, written to the section on save. */
  readonly failStrategies = signal(new FailStrategyList());
  /** Bumped on every edit of the working copy (its strategies are edited in place). */
  private readonly failStrategiesEdits = signal(0);

  /** What applies while this section's list is empty. */
  readonly inheritedStrategies = computed(() =>
    inheritStrategies(this.fallbacks().map(fallback => ({ source: fallback.source, list: fallback.section.failStrategies }))));

  // The advanced cards (strategies, profile, templates) start collapsed, with a one-line summary in their header. The
  // strategies card starts open when the section has strategies (its own list or a template), and opens by itself while
  // the configuration check finds a problem in it. It follows the list as loaded, not each edit, so emptying it while
  // editing does not collapse it.
  private readonly failHasProblems = computed(() => this.failStrategyProblems().length > 0);
  private readonly failHasStrategies = computed(() => this.failStrategies().strategies.length > 0
    || untracked(() => this.listUses()['default_strategy_item_fail'] !== null)
    || this.templated()['default_strategy_item_fail'] !== undefined);
  readonly failOpen = linkedSignal(() => this.failHasStrategies() || this.failHasProblems());
  readonly profileOpen = signal(false);
  /** The events card opens by itself while the configuration check finds a problem in an event. */
  private readonly eventsHaveProblems = computed(() => this.problems()
    .some(problem => problem.template === undefined && MAP_EVENTS.some(event => problem.path === '/' + event.key || problem.path.startsWith('/' + event.key + '/'))));
  readonly eventsOpen = linkedSignal(() => this.eventsHaveProblems());
  readonly templatesOpen = signal(false);

  /** What the strategies card holds, for its collapsed header. */
  readonly failSummary = computed(() => {
    this.failStrategiesEdits();
    const use = this.listUses()['default_strategy_item_fail'];
    if (use !== null) {
      return `Template "${this.useName(use)}"`;
    }
    if (this.templated()['default_strategy_item_fail'] !== undefined) {
      return 'Set by template';
    }
    const count = this.failStrategies().strategies.length;
    if (count > 0) {
      return `This section's list (${count} ${count === 1 ? 'strategy' : 'strategies'})`;
    }
    return `None set: ${this.inheritedStrategies().source} applies`;
  });

  /** The profile card is shown only when the section uses a profile or there is one to choose. */
  readonly showProfile = computed(() =>
    this.profile() !== null || this.templated()['template'] !== undefined || this.profileOptions().length > 0);

  readonly profileSummary = computed(() =>
    this.profile()?.name ?? (this.templated()['template'] !== undefined ? 'Set by template' : 'None'));

  /** A use's template by name (a library template is referred to by id). */
  private useName(use: TemplateUse): string {
    const name = use.name ?? '';
    if (use.source === 'public') {
      const known = this.publicTemplates.known().get(name);
      return known === undefined ? 'Public template' : publicTemplateLabel(known);
    }
    return use.source === 'user' ? this.library.templates().find(template => template._id === name)?.name ?? 'Missing template' : name;
  }

  /** The events that do something, for the collapsed header (the action lists are edited in place). */
  eventsSummary(): string {
    const set = this.mapEvents().flatMap(event => {
      if (this.listUses()[event.key] !== null || this.eventTemplate(event.key) !== undefined) {
        return [`${event.label}: template`];
      }
      const count = this.eventActions()[event.key].actions.length;
      return count === 0 ? [] : [`${event.label}: ${count} ${count === 1 ? 'action' : 'actions'}`];
    });
    return set.length === 0 ? 'None' : set.join('; ');
  }

  /** How many templates the section defines, for the collapsed header (the library is edited in place). */
  templatesSummary(): string {
    const count = this.templates().definitions.length;
    return count === 0 ? 'None' : `${count} ${count === 1 ? 'template' : 'templates'}`;
  }

  /** What applies to an item without its own list: this section's list as being edited, then the fallbacks'. */
  private readonly itemInheritedStrategies = computed(() => {
    this.failStrategiesEdits();
    return inheritStrategies([
      { source: "this map section's list", list: this.failStrategies() },
      ...this.fallbacks().map(fallback => ({ source: fallback.source, list: fallback.section.failStrategies }))
    ]);
  });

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
    this.context.outer = inject(SectionContext, { skipSelf: true, optional: true });
    this.context.hasUnsavedChanges = () => this.form.dirty;
    this.context.markEdited = () => this.markEdited();
    this.graphicEditing.accepted = () => this.form.controls.edited.markAsDirty();
    effect(() => {
      const ids = this.storedPublic();
      untracked(() => void this.publicTemplates.ensure(ids));
    });
    effect(() => {
      const inherited = this.itemInheritedStrategies();
      untracked(() => this.context.itemInheritedStrategies.set(inherited));
    });
    effect(() => {
      const { mapIndex, device } = this.place();
      // resolved again after each load and save
      this.adventure?.expanded();
      untracked(() => void this.resolveGraphics(mapIndex, device));
      untracked(() => void this.askDifficulty(mapIndex, device));
    });
    effect(() => {
      // again after each load and save
      this.adventure?.expanded();
      this.place();
      if (this.graphicsOpen()) {
        untracked(() => void this.askBackground());
      }
    });
    effect(() => {
      this.graphicsEdits();
      const inherited = this.inheritedGraphics().map(({ graphics }) => graphics.styles);
      const saved = this.savedStyles();
      // those of an `appearance` set by a template are only known as saved
      const styles = this.templated()['appearance'] !== undefined ? saved ?? {} : stylesInEffect([this.graphics().styles, ...inherited], saved);
      untracked(() => this.context.graphicStyles.set(styles as EstilosGraficos));
    });
    effect(() => {
      const color = this.templated()['base_color'] === undefined ? this.baseColor() : null;
      const background = this.backgroundInEffect();
      const { mapIndex, device } = this.place();
      // again after each load and save
      this.adventure?.expanded();
      untracked(() => void this.publishColors(color, background, mapIndex, device));
    });
    effect(() => {
      this.graphicsEdits();
      const own = this.graphics();
      const inherited = this.inheritedGraphics();
      const sections = [own, ...inherited.map(({ graphics }) => graphics)];
      // the graphics of a whole template, or kept as a whole, are not read
      const unknown = this.templateBody() || this.templated()['appearance'] !== undefined || own.keptDefaults !== undefined;
      untracked(() => this.context.boardGraphics.set(unknown ? null : boardGraphics(own, inherited)));
      untracked(() => this.context.itemGraphics.set({
        named: value => namedGraphic(value, sections),
        inherited: role => {
          const slot = own.slot({ entity: 'item', role });
          return slot.isSet ? { source: 'this section', value: namedGraphic(slot.getSnakeParams(), sections) }
            : inheritedGraphic(own, inherited, { entity: 'item', role });
        }
      }));
    });
    effect(() => {
      const suggestions = this.variableSuggestions();
      untracked(() => this.context.variableSuggestions.set(suggestions));
    });
    effect(() => {
      const options = this.templateOptions();
      const place = this.place();
      untracked(() => { this.context.templateOptions.set(options); this.context.place.set(place); });
    });
    effect(onCleanup => {
      const host = this.hostGroup();
      untracked(() => host.setControl('section', this.form));
      onCleanup(() => host.removeControl('section'));
    });
    // Reload the form whenever a different section is received.
    effect(() => {
      this.section();
      untracked(() => {
        this.load();
        // nothing typed before is in another section
        this.hostGroup().markAsPristine();
      });
    });
    effect(onCleanup => {
      const subscription = this.events().subscribe(command => untracked(() => this.run(command)));
      onCleanup(() => subscription.unsubscribe());
    });
  }

  private graphicsRuns = 0;

  private async resolveGraphics(mapIndex: number | null, device: SectionDevice): Promise<void> {
    const run = ++this.graphicsRuns;
    const { templated, graphics } = this.section();
    const templates = templated['appearance'] !== undefined || containsTemplateUse(graphics.styles.getSnakeParams());
    const [found, styles] = this.templateBody() ? [null, null] : await Promise.all([
      this.adventure?.inheritedAppearances(mapIndex, device) ?? null, templates ? this.adventure?.graphicStyles(mapIndex, device) ?? null : null
    ]);
    if (run === this.graphicsRuns) {
      this.savedStyles.set(styles);
      this.resolvedGraphics.set(found?.map(({ appearance, ...rest }) => ({ ...rest, graphics: new SectionGraphics(asRecord(appearance)) })) ?? null);
    }
  }

  numberGroup(field: NumberField): FormGroup<NumberFieldControls> {
    const group = this.form.controls.numbers.controls[field.key];
    if (group === undefined) {
      throw new Error(`no controls for ${field.key}`);
    }
    return group;
  }

  setNumberDefined(field: NumberField, defined: boolean): void {
    const start = field === this.backgroundVariation ? this.backgroundNow().variation : this.contextualDefault(field) ?? field.fromDifficulty?.(this.difficultyInEffect());
    if (defined && start !== undefined) {
      // a map's default beyond its slider starts at the slider's end
      this.numberGroup(field).controls.value.setValue(field.key === 'difficulty_index' ? Math.min(start, field.sliderMax ?? start) : start);
    }
    this.numberDefined.update(values => ({ ...values, [field.key]: defined }));
    if (!defined) {
      this.storeExpression(field.key, null);
    }
    this.enableNumber(field, defined);
  }

  /** The difficulty as edited here, else the first one set by what the game reads after this section, else 1. */
  private difficultyInEffect(): number {
    const own = this.form.controls.numbers.controls['difficulty']?.getRawValue();
    if (own?.define) {
      return own.value;
    }
    const general = asRecord(asRecord(this.adventure?.configuration())['general_configurations'])['general'];
    const inherited = [...this.fallbacks().map(fallback => fallback.section), general]
      .map(section => section instanceof AdventureGlobalParameters ? section.difficulty : num(asRecord(section)['difficulty']));
    return inherited.find(difficulty => difficulty !== null) ?? 1;
  }

  /** A number input only takes part in validation while it is shown. */
  private enableNumber(field: NumberField, defined: boolean): void {
    if (field.control === 'number') {
      const control = this.numberGroup(field).controls.value;
      if (defined && this.expressions()[field.key] === undefined) {
        control.enable({ emitEvent: false });
      } else {
        control.disable({ emitEvent: false });
      }
    }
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
      // a variable or a calculation takes the number's place
      if (this.expressions()['dimension_x'] !== undefined) {
        group.controls.inputDimensionX.disable({ emitEvent: false });
      }
      if (this.expressions()['dimension_y'] !== undefined) {
        group.controls.inputDimensionY.disable({ emitEvent: false });
      }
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
    const expressions: Record<string, unknown> = {};
    for (const field of NUMBER_FIELDS) {
      const kept = field.template(section);
      if (this.isEditable(field, kept)) {
        expressions[field.key] = kept;
      }
    }
    for (const axis of ['x', 'y'] as const) {
      const size = section.dimensions?.templated['size_' + axis];
      if (isEditableExpression(size)) {
        expressions['dimension_' + axis] = size;
      }
    }
    this.expressions.set(expressions);
    this.formRevision.update(n => n + 1);
    for (const field of NUMBER_FIELDS) {
      const value = field.read(section);
      const set = value !== null || expressions[field.key] !== undefined;
      defined[field.key] = set;
      this.numberGroup(field).setValue({ define: set, value: value ?? this.contextualDefault(field) ?? field.defaultValue });
      this.enableNumber(field, set);
    }
    this.cleared.set(new Set());
    this.baseColor.set(section.baseColor);
    this.backgroundRuns++;
    this.backgroundColor.set(section.backgroundColor);
    this.graphicEditing.drop();
    this.graphics.set(section.graphics.clone());
    this.numberDefined.set(defined);
    const dimensions = section.dimensions;
    this.form.controls.defineDimensions.setValue(dimensions !== null);
    this.defineDimensions.set(dimensions !== null);
    this.form.controls.dimensions.setValue({
      inputDimensionX: expressions['dimension_x'] === undefined ? dimensions?.x ?? 20 : 20,
      inputDimensionY: expressions['dimension_y'] === undefined ? dimensions?.y ?? 20 : 20
    });
    this.enableDimensions();
    this.form.controls.defineFruitRequired.setValue(section.fruitRequired !== null);
    this.defineFruitRequired.set(section.fruitRequired !== null);
    this.form.controls.defineSimultaneousFruit.setValue(section.simultaneousFruit !== null);
    this.defineSimultaneousFruit.set(section.simultaneousFruit !== null);
    this.failStrategies.set(section.failStrategies?.clone() ?? new FailStrategyList());
    const templates = section.templates?.clone() ?? new TemplateLibrary();
    this.loadedNames = new Map(templates.definitions.map(definition => [definition, definition.name]));
    this.templates.set(templates);
    this.listUses.set({
      default_strategy_item_fail: editableUse(section.templated['default_strategy_item_fail']),
      on_start: editableUse(section.onStart?.templatedActions),
      on_finish: editableUse(section.onFinish?.templatedActions),
      on_die: editableUse(section.onDieParameters?.templated['set_conditions'])
    });
    this.profile.set(section.profile === null ? null : TemplateUse.fromConfiguration(section.profile.getSnakeParams()));
    this.eventActions.set({
      on_start: section.onStart?.actions?.clone() ?? new ActionList(),
      on_finish: section.onFinish?.actions?.clone() ?? new ActionList(),
      on_die: section.onDieParameters?.actions?.clone() ?? new ActionList()
    });
    // added here, once the inputs it reads are set
    this.form.addValidators([this.appearanceValidator, this.graphicsValidator]);
    this.form.updateValueAndValidity();
  }

  /** The raw value behind an event's actions (the whole event or its `set_conditions`), when a template sets it. */
  eventTemplate(key: EventKey): unknown {
    const section = this.section();
    if (key === 'on_die') {
      return section.onDieParameters?.templated['set_conditions'];
    }
    const event = key === 'on_start' ? section.onStart : section.onFinish;
    return section.templated[key] ?? event?.templatedActions;
  }

  /** An edit outside the form controls: shows the Save and Cancel buttons. */
  markEdited(): void {
    // writing a draft applies the bodies of the templates, which is no edit of the author
    if (this.context.draft === null) {
      this.form.controls.edited.markAsDirty();
    }
    this.form.updateValueAndValidity();
  }

  failStrategiesChanged(): void {
    this.failStrategiesEdits.update(n => n + 1);
    this.markEdited();
  }

  private run(command: SectionCommand): void {
    if (command === 'save') {
      // the body of a template is also saved for a draft, which leaves the edit open
      if ((this.context.outer?.draft ?? null) === null) {
        this.graphicEditing.current()?.finish();
      }
      this.save();
    } else if (command === 'cancel') {
      this.cancel();
    } else {
      this.writeDraft(command);
    }
  }

  private save(): void {
    const section = this.section();
    this.write(section).forEach(rename => this.adventure?.renameOnSave(rename));
    const templates = this.templates();
    if (!this.templateBody()) {
      this.adventure?.useGraphicsOnSave(this.place(), templates);
    }
    this.cleared.set(new Set());
    this.loadedNames = new Map(templates.definitions.map(definition => [definition, definition.name]));
  }

  /** Writes the form for a moment: the model is put back afterwards, so nothing here can be forgotten or queued. */
  private writeDraft(draft: SectionDraft): void {
    this.context.draft = draft;
    try {
      this.write(this.section()).forEach(rename => draft.rename(rename));
    } finally {
      this.context.draft = null;
    }
  }

  /** Puts the form into the model, for a save or a draft. Returns the renamed templates, whose uses must follow. */
  private write(section: SectionParameters): TemplateRename[] {
    this.context.beforeSave.forEach(apply => apply());
    this.cleared().forEach(field => section.clearKept(field));
    section.baseColor = this.baseColor();
    section.backgroundColor = this.backgroundColor();
    section.graphics = this.graphics().clone();
    // the children write first: their objects are set to null below when their switch is off
    this.eventSave.next(true);
    for (const field of this.numberFields()) {
      this.saveNumber(section, field);
    }
    if (this.scope() === 'global' && this.dimensionsKept() === undefined) {
      this.saveDimensions(section);
    }
    if (!this.defineFruitRequired()) {
      section.fruitRequired = null;
    }
    if (!this.defineSimultaneousFruit()) {
      section.simultaneousFruit = null;
    }
    this.saveListUses(section);
    this.saveEvents(section);
    if (section.templated['default_strategy_item_fail'] === undefined && this.listUses().default_strategy_item_fail === null) {
      const strategies = this.failStrategies().clone();
      section.failStrategies = strategies.getSnakeParams() === null ? null : strategies;
    }
    return this.saveTemplates(section);
  }

  /** Writes a field's number, variable or calculation; one a template sets is left as it is. */
  private saveNumber(section: SectionParameters, field: NumberField): void {
    const kept = field.template(section);
    if (kept !== undefined && !this.isEditable(field, kept)) {
      return;
    }
    const { define, value } = this.numberGroup(field).getRawValue();
    const expression = define ? this.expressions()[field.key] : undefined;
    if (expression !== undefined) {
      // an unedited one stays where and as it was loaded
      if (expression !== kept) {
        field.write(section, null);
        section.setKept(field.key, expression);
      }
      return;
    }
    if (kept !== undefined) {
      section.clearKept(field.key);
    }
    field.write(section, define ? value : null);
  }

  /** Writes the templates (only the valid ones are saved) and the profile. Returns the renamed ones. */
  private saveTemplates(section: SectionParameters): TemplateRename[] {
    const templates = this.templates();
    const invalid = templates.invalid();
    const renames: TemplateRename[] = [];
    for (const [definition, loadedName] of this.loadedNames) {
      if (templates.definitions.includes(definition) && !invalid.has(definition) && definition.name !== loadedName) {
        renames.push({ from: loadedName, to: definition.name, ...this.place() });
      }
    }
    section.templates = templates.getSnakeParams() === null ? null : templates.clone();
    const profile = this.profile();
    section.profile = profile === null || profile.name === null ? null : TemplateUse.fromConfiguration(profile.getSnakeParams());
    return renames;
  }

  /** Bases the section on a map-section template, or on none. */
  setProfile(name: string): void {
    if (name === '') {
      this.profile.set(null);
    } else {
      const use = TemplateUse.fromConfiguration({ template: name });
      this.profile.set(use);
    }
    this.markEdited();
  }

  private cancel(): void {
    this.eventSave.next(false);
    this.load();
  }

  /** Writes the events' actions; an event left with nothing is dropped. Runs after the on-die editor saved. */
  private saveEvents(section: SectionParameters): void {
    const actions = this.eventActions();
    if (this.eventTemplate('on_start') === undefined) {
      section.onStart = this.withActions(section.onStart, actions.on_start);
    }
    if (this.eventTemplate('on_finish') === undefined) {
      section.onFinish = this.withActions(section.onFinish, actions.on_finish);
    }
    if (this.eventTemplate('on_die') === undefined && section.templated['on_die'] === undefined) {
      const onDieActions = actions.on_die.clone();
      if (onDieActions.getSnakeParams() !== null) {
        (section.onDieParameters ??= new OnDieParameters()).actions = onDieActions;
      } else if (section.onDieParameters !== null) {
        section.onDieParameters.actions = null;
        if (section.onDieParameters.getSnakeParams() === null) {
          section.onDieParameters = null;
        }
      }
    }
  }

  /** The event (the loaded one, so it keeps its other keys) with the actions, or null when it holds nothing. */
  private withActions(event: MapEvent | null, list: ActionList): MapEvent | null {
    const actions = list.clone();
    const saved = event ?? new MapEvent();
    saved.actions = actions.getSnakeParams() === null ? null : actions;
    return saved.getSnakeParams() === null ? null : saved;
  }

  /** Edits the loaded object in place, so it keeps the keys the editor does not model. */
  private saveDimensions(section: SectionParameters): void {
    if (!this.defineDimensions()) {
      section.dimensions = null;
      return;
    }
    const { inputDimensionX, inputDimensionY } = this.form.controls.dimensions.getRawValue();
    const dimensions = section.dimensions ??= new Dimensions();
    for (const [axis, key, value] of [['x', 'size_x', inputDimensionX], ['y', 'size_y', inputDimensionY]] as const) {
      const expression = this.expressions()['dimension_' + axis];
      if (expression === undefined) {
        delete dimensions.templated[key];
        dimensions[axis] = value;
      } else {
        dimensions.templated[key] = structuredClone(expression);
        dimensions[axis] = 0;
      }
    }
  }

  private dimensionXValidations(): NumericValidationParameters {
    return new NumericValidationParameters('Dimension X', 'inputDimensionX', 1, 20, 100);
  }

  private dimensionYValidations(): NumericValidationParameters {
    return new NumericValidationParameters('Dimension Y', 'inputDimensionY', 1, 15, 100);
  }
}
