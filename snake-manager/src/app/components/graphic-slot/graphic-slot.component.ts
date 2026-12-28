import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import type { LugarGrafica } from '../../engine/snake-engine';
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
import { injectGraphicContent } from './graphic-content';
import { GraphicGenerationService } from '../../services/graphic-generation.service';
import { GraphicValueComponent } from './graphic-value.component';
import { UnusedGraphicOptionsComponent } from './unused-graphic-options.component';

const GAME_DEFAULT = 'Game default';

/**
 * The graphic of one place: which template it uses, with its preview, its parameters and a way to clear it, or what
 * applies while none is chosen. A graphic set by name or by hand is read-only: it can be cleared or replaced. Edits the
 * slot in place.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DefaultGraphicComponent, GraphicParametersComponent, GraphicValueComponent, TemplateUseEditorComponent, TemplatedBadgeComponent, UnusedGraphicOptionsComponent],
  selector: 'app-graphic-slot',
  templateUrl: './graphic-slot.component.html'
})
export class GraphicSlotComponent {
  readonly slot = input.required<GraphicSlot>();
  /** The type of the templates it takes. */
  readonly kind = input.required<GraphicKind>();
  readonly label = input.required<string>();
  /** Its place in the game's defaults (`walls.entity`), to draw the game's own graphic; null: it has none. */
  readonly place = input<LugarGrafica | null>(null);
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

  private readonly section = inject(SectionContext, { optional: true });
  private readonly library = inject(UserTemplateService);
  private readonly publicTemplates = inject(PublicTemplateService);

  /** The place whose default graphic is drawn beside "Game default"; null where what applies is unknown. */
  readonly defaultPlace = computed(() => this.emptyText() === GAME_DEFAULT ? this.place() : null);

  /** Bumped on every edit (the slot is edited in place). */
  private readonly revision = signal(0);
  readonly kept = computed(() => { this.revision(); return this.slot().kept; });
  readonly value = computed(() => { this.revision(); return this.slot().use?.getSnakeParams() ?? null; });
  readonly options = computed(() => this.section?.templatesOfKind(this.kind()) ?? []);
  readonly content = injectGraphicContent(() => this.value(), () => this.kind());
  readonly controls = computed(() => {
    const content = this.content();
    return content ? graphicControls(content.body, content.info) : [];
  });
  readonly name = computed(() => {
    this.revision();
    const use = this.slot().use;
    if (use === null) {
      return null;
    }
    const option = this.options().find(({ name, source }) => name === use.name && (source ?? null) === use.source);
    return option === undefined ? missingTemplateLabel(use, this.library.templates(), this.publicTemplates.known())
      : `${option.label ?? option.name}${option.disabled ? ' (disabled)' : ''}`;
  });

  /** The use being chosen, as `template-use-editor` edits it; null while the chooser is closed. */
  readonly choosing = linkedSignal<GraphicSlot, TemplateUse | null>({ source: this.slot, computation: () => null });
  readonly adjusting = linkedSignal<GraphicSlot, boolean>({ source: this.slot, computation: () => false });

  private readonly generator = inject(GraphicGenerationService);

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
        this.choosing.set(null);
        slot.choose(own);
        if (other !== undefined) {
          this.pairChosen.emit(other);
        }
        this.edited();
      }
    });
  }

  toggleChoosing(): void {
    this.choosing.update(choosing => choosing === null ? new TemplateUse() : null);
  }

  /** Takes the chosen template with its default values; the one already in use keeps those it has. */
  choose(use: TemplateUse): void {
    const current = this.slot().use;
    this.choosing.set(null);
    if (current === null || current.name !== use.name || current.source !== use.source) {
      this.slot().choose(use);
      this.edited();
    }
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
    this.slot().clear();
    this.choosing.set(null);
    this.adjusting.set(false);
    this.edited();
  }

  private edited(): void {
    this.revision.update(n => n + 1);
    this.changed.emit();
  }
}
