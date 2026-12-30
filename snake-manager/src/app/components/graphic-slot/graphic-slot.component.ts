import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, TemplateRef, afterNextRender, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import type { LugarGrafica } from '../../engine/snake-engine';
import { DefaultGraphicPlace, DefaultGraphicSettings, defaultGraphicPlace, defaultGraphicSettings, drawnPlace } from '../../models/defaultGraphic';
import { graphicControls } from '../../models/graphicTemplate';
import { GraphicSlot, InheritedGraphic } from '../../models/sectionGraphics';
import { GraphicKind } from '../../models/templateLibrary';
import { TemplateUse } from '../../models/templateUse';
import { PublicTemplateService } from '../../services/public-template.service';
import { UserTemplateService } from '../../services/user-template.service';
import { hasKeys } from '../../utils';
import { missingTemplateLabel } from '../../variables/template-registry';
import { GraphicParametersComponent } from '../graphic-parameters/graphic-parameters.component';
import { SectionContext, SectionGraphicLibrary } from '../section-parameters/section-context';
import { TemplateUseEditorComponent } from '../template-use-editor/template-use-editor.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { DefaultGraphicComponent } from './default-graphic.component';
import { DefaultGraphicSettingsComponent } from './default-graphic-settings.component';
import { injectGraphicContent } from './graphic-content';
import { GraphicEdit, GraphicEditing } from './graphic-editing';
import { GraphicGenerationService } from '../../services/graphic-generation.service';
import { GraphicValueComponent } from './graphic-value.component';
import { UnusedGraphicOptionsComponent } from './unused-graphic-options.component';

const GAME_DEFAULT = 'Game default';
/** The game's own graphic, once it is chosen. */
const CHOSEN_DEFAULT = "Game's default";

/** What is open: the list, with the use being chosen as `template-use-editor` edits it, or the settings, with how to undo them. */
type OpenEdit = { choosing: TemplateUse } | { choosing: null; restore: () => void };

/**
 * The graphic of one place: which template it uses, with its preview, its parameters and a way to clear it, the game's own
 * graphic with its settings, or what applies while none is chosen. A graphic set by name or by hand is read-only: it can be cleared or replaced. Edits the
 * slot in place, and one place at a time (`GraphicEditing`): while its list or its settings are open, their buttons take
 * the place of the others.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DefaultGraphicComponent, DefaultGraphicSettingsComponent, GraphicParametersComponent, GraphicValueComponent, NgTemplateOutlet, TemplateUseEditorComponent, TemplatedBadgeComponent, UnusedGraphicOptionsComponent],
  selector: 'app-graphic-slot',
  templateUrl: './graphic-slot.component.html'
})
export class GraphicSlotComponent implements GraphicEdit {
  readonly slot = input.required<GraphicSlot>();
  /** The type of the templates it takes. */
  readonly kind = input.required<GraphicKind>();
  readonly label = input.required<string>();
  /** How the other places name it while it is edited, when its label says too little. */
  readonly fullLabel = input<string | null>(null);
  /** Its place in the game's defaults (`walls.entity`) or a wall zone, to draw the game's own graphic and to choose it; null: it has none. */
  readonly place = input<LugarGrafica | DefaultGraphicPlace | null>(null);
  /** Where it is in a template's body, for the settings of the game's graphic that can be parameters. */
  readonly paramField = input<string | null>(null);
  /** Prefix of the element ids. */
  readonly key = input.required<string>();
  /** The graphic that applies while none is chosen; null: `emptyText`. */
  readonly inherited = input<InheritedGraphic | null>(null);
  readonly emptyText = input(GAME_DEFAULT);
  /** The type of the place that goes with this one (the snake's head and body): one generation can fill both. */
  readonly pairKind = input<GraphicKind | null>(null);
  readonly changed = output<void>();
  /** The graphic generated for the other place of the pair. */
  readonly pairChosen = output<TemplateUse>();
  /** The settings of the game's graphic, where they are kept out of the slot (all the walls); null: they are the slot's. */
  readonly settingsPanel = input<TemplateRef<unknown> | null>(null);
  /** Whether any of those is set. */
  readonly panelSet = input(false);
  /** The author clears the place, and those settings with it. */
  readonly panelCleared = output<void>();
  /** Takes a copy of those settings, and returns how to put it back. */
  readonly panelCopy = input<(() => () => void) | null>(null);

  private readonly section = inject(SectionContext, { optional: true });
  private readonly library = inject(UserTemplateService);
  private readonly publicTemplates = inject(PublicTemplateService);

  /** The place whose default graphic is drawn beside "Game default"; null where what applies is unknown. */
  readonly defaultPlace = computed(() => {
    const place = this.place();
    return this.emptyText() === GAME_DEFAULT && place !== null ? drawnPlace(place) : null;
  });
  /** The place, where the game's own graphic can be chosen; null for an effect. */
  readonly ownPlace = computed(() => defaultGraphicPlace(this.place()));
  readonly chosenDefault = CHOSEN_DEFAULT;
  readonly drawnPlace = drawnPlace;

  /** Bumped on every edit (the slot is edited in place). */
  private readonly revision = signal(0);
  readonly kept = computed(() => { this.revision(); return this.slot().kept; });
  readonly value = computed(() => {
    this.revision();
    const { use, settings } = this.slot();
    return (use ?? settings)?.getSnakeParams() ?? null;
  });
  /** The settings opened in an empty place: they choose the game's graphic with the first change. */
  private readonly draft = linkedSignal<GraphicSlot, DefaultGraphicSettings | null>({ source: this.slot, computation: () => null });
  /** The settings of the game's graphic, chosen or about to be. */
  readonly settings = computed(() => { this.revision(); return this.slot().settings ?? this.draft(); });
  readonly drawnSettings = computed(() => { this.revision(); return this.settings()?.getSnakeParams() ?? null; });
  /** The game's own graphic is what is seen here, so its settings are offered. */
  readonly canAdjustDefault = computed(() => {
    const place = this.ownPlace();
    const value = this.value();
    if (place === null || this.kept() !== undefined) {
      return false;
    }
    const inherited = this.inherited();
    // all the walls have one style, whichever section chose them
    return value !== null ? defaultGraphicSettings(value) !== null
      : inherited === null || place === 'walls.entity' && defaultGraphicSettings(inherited.value) !== null;
  });
  /** The game's graphic is seen here with settings kept out of the slot. */
  readonly adjustedOutside = computed(() => this.panelSet() && this.canAdjustDefault());
  readonly options = computed(() => this.section?.templatesOfKind(this.kind()) ?? []);
  readonly content = injectGraphicContent(() => this.value(), () => this.kind());
  readonly controls = computed(() => {
    const content = this.content();
    return content ? graphicControls(content.body, content.info, this.kind()) : [];
  });
  readonly name = computed(() => {
    this.revision();
    const { use, settings } = this.slot();
    if (use === null) {
      return settings === null ? null : CHOSEN_DEFAULT;
    }
    const option = this.options().find(({ name, source }) => name === use.name && (source ?? null) === use.source);
    return option === undefined ? missingTemplateLabel(use, this.library.templates(), this.publicTemplates.known())
      : `${option.label ?? option.name}${option.disabled ? ' (disabled)' : ''}`;
  });

  /** A place with another graphic object starts closed. */
  readonly open = linkedSignal<GraphicSlot, OpenEdit | null>({ source: this.slot, computation: () => null });
  /** The use being chosen; null while the list is closed. */
  readonly choosing = computed(() => this.open()?.choosing ?? null);
  readonly adjusting = computed(() => this.open()?.choosing === null);
  /** Its settings or parameters can be changed; otherwise it is only seen larger. */
  readonly adjustable = computed(() => this.controls().length > 0 || this.canAdjustDefault());

  private readonly edits = inject(GraphicEditing, { optional: true }) ?? new GraphicEditing();
  /** Why its buttons are disabled: another place is being edited; null: they are not. */
  readonly blocked = computed(() => this.open() === null ? this.edits.reason() : null);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  private readonly generator = inject(GraphicGenerationService);

  constructor() {
    // its group or the menu was folded: what was changed is kept
    inject(DestroyRef).onDestroy(() => {
      if (this.edits.current() === this) {
        this.finish();
      }
    });
  }

  editing(): boolean {
    return this.open() !== null;
  }

  editingLabel(): string {
    return this.fullLabel() ?? this.label();
  }

  finish(): void {
    this.open.set(null);
    this.draft.set(null);
    this.edits.keep();
  }

  /** Asks for a graphic of this type; accepting it also chooses it here. */
  generate(): void {
    const pair = this.pairKind();
    const slot = this.slot();
    this.generator.open({
      kind: this.kind(), pair: pair !== null, library: this.graphicLibrary(),
      use: uses => {
        const own = uses.get(this.kind());
        const other = pair === null ? undefined : uses.get(pair);
        if (own === undefined || slot !== this.slot()) {
          return;
        }
        // an edit open in another place goes on
        if (this.editing()) {
          this.finish();
        }
        slot.choose(own);
        if (other !== undefined) {
          this.pairChosen.emit(other);
        }
        this.edited();
      }
    });
  }

  startChoosing(): void {
    this.start({ choosing: new TemplateUse() }, '_cancel');
  }

  /** Opens the settings. In an empty place nothing is chosen until one changes. */
  startAdjusting(): void {
    const slot = this.slot();
    const copy = slot.copy();
    const restorePanel = this.panelCopy()?.();
    this.draft.set(this.value() === null && this.canAdjustDefault() && this.settingsPanel() === null ? new DefaultGraphicSettings() : null);
    this.start({ choosing: null, restore: () => { slot.restore(copy); restorePanel?.(); } }, this.adjustable() ? '_ok' : '_close');
  }

  private start(edit: OpenEdit, focused: string): void {
    this.edits.start(this);
    this.open.set(edit);
    this.focus(focused);
  }

  /** Ok, or Close: what was changed stays, not saved yet. */
  accept(): void {
    this.finish();
    this.focus('_adjust', '_choose');
  }

  /** Closes the list, or the settings with what there was when they were opened. */
  cancel(): void {
    const open = this.open();
    this.open.set(null);
    this.draft.set(null);
    if (open?.choosing === null) {
      this.edits.undo(open.restore, () => this.edited());
      this.focus('_adjust', '_choose');
    } else {
      this.focus('_choose');
    }
  }

  /** Moves the focus, once drawn, to the first of the buttons that is there. */
  private focus(...ids: string[]): void {
    afterNextRender(() => {
      const buttons = ids.map(id => this.host.nativeElement.querySelector<HTMLElement>(`[id="${this.key()}${id}"]`));
      buttons.find(button => button !== null)?.focus();
    }, { injector: this.injector });
  }

  private closeList(): void {
    this.open.set(null);
    this.focus('_choose');
  }

  /** Takes the chosen template with its default values; the one already in use keeps those it has. */
  choose(use: TemplateUse): void {
    const current = this.slot().use;
    this.closeList();
    if (current === null || current.name !== use.name || current.source !== use.source) {
      this.slot().choose(use);
      this.edited();
    }
  }

  /** Takes the game's own graphic, also in place of an inherited one. */
  chooseDefault(): void {
    this.closeList();
    if (this.slot().settings === null) {
      this.slot().chooseDefault();
      this.edited();
    }
  }

  settingsChanged(): void {
    const draft = this.draft();
    if (draft !== null) {
      this.slot().chooseDefault(draft);
      this.draft.set(null);
    }
    this.edited();
  }

  /** The templates of the section, where an unused graphic can be copied; null outside an adventure. */
  graphicLibrary(): SectionGraphicLibrary | null {
    return this.section?.graphicLibrary() ?? null;
  }

  /** Uses an unused graphic, just copied to the section with this name. */
  chooseCopied(name: string): void {
    const use = new TemplateUse();
    use.name = name;
    this.choose(use);
  }

  setValues(values: Record<string, unknown>): void {
    const use = this.slot().use;
    if (use !== null) {
      use.parameters = values;
      use.withParameters = hasKeys(values);
      this.edited();
    }
  }

  clear(): void {
    if (this.adjustedOutside()) {
      this.panelCleared.emit();
    }
    this.slot().clear();
    this.edited();
  }

  private edited(): void {
    this.revision.update(n => n + 1);
    if (this.adjusting()) {
      this.edits.change(() => this.changed.emit());
    } else {
      this.changed.emit();
    }
  }
}
