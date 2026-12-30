import { Injectable, signal } from '@angular/core';
import type { EstilosGraficos } from 'src/app/engine/snake-engine';
import { BoardGraphics, GraphicRole, InheritedGraphic, WallZone } from 'src/app/models/sectionGraphics';
import { InheritedStrategies } from 'src/app/models/failStrategy';
import { SectionParameters } from 'src/app/models/sectionParameters';
import { VariableSuggestion } from '../action-list/action-list.component';
import { SectionDevice } from 'src/app/engine/configuration-check';
import { GraphicLibrary } from 'src/app/models/graphicGeneration';
import { GraphicOrigin } from 'src/app/models/templateLibrary';
import { TemplateOption } from 'src/app/variables/template-registry';
import type { SectionDraft } from 'src/app/variables/adventure-context';

/** What a host asks of its section editor: write its values into the model, load them again, or write them for a draft. */
export type SectionCommand = 'save' | 'cancel' | SectionDraft;

/** A section the game reads after another one, for a key the other leaves unset. */
export interface SectionFallback {
  /** How the editor names it, for example "the map's general section". */
  source: string;
  section: SectionParameters;
}

/** The board being drawn: its size and where its walls are. */
export interface DrawnBoard {
  columns: number;
  rows: number;
  walls: readonly (readonly boolean[])[];
}

/** The graphics that apply to an item without its own. */
export interface ItemGraphics {
  inherited(role: GraphicRole): InheritedGraphic | null;
  /** The definition of a graphic an item refers to by name, or the value itself. */
  named(value: unknown): unknown;
}

/** The cells an author marked on the board, both corners included. */
export interface MarkedCells {
  fromI: number;
  toI: number;
  fromJ: number;
  toJ: number;
}

/** A wall zone being marked on the board: each rectangle dragged there replaces its place, until the author is done. */
export interface ZoneMarking {
  /** The zone's name and its place now, in words (read from signals). */
  name(): string;
  place(): string;
  mark(cells: MarkedCells): void;
  stop(): void;
}

/** The section's templates, for a graphic generated from one of its places. */
export interface SectionGraphicLibrary extends GraphicLibrary {
  /** The generated ones that are not saved yet: they can be used at once. */
  unsaved(): readonly TemplateOption[];
  /** True while the section has a copy of that unused graphic. */
  holds(origin: GraphicOrigin): boolean;
}

/** What the editor of a template changes in the options of the pickers nested in it (InnerTemplateScope). */
export interface InnerOptions {
  offered(options: readonly TemplateOption[]): TemplateOption[];
}

interface PlainColor {
  red: number;
  green: number;
  blue: number;
}
// an equal colour draws nothing again
const sameColor = (a: PlainColor | null, b: PlainColor | null) => JSON.stringify(a) === JSON.stringify(b);

/**
 * What the editors nested in a section (the board's fruit list) need to know about it. Provided by each
 * SectionParametersComponent, so nested components inject the one of their own section.
 */
@Injectable()
export class SectionContext {
  /** The strategies an item without its own uses: its section's (as being edited), then the fallbacks'. */
  readonly itemInheritedStrategies = signal<InheritedStrategies | null>(null);
  /** The variable names to suggest in the section's editors (see SectionParametersComponent). */
  readonly variableSuggestions = signal<readonly VariableSuggestion[]>([]);
  /** The templates values in this section can use (see `visibleTemplates`). */
  readonly templateOptions = signal<readonly TemplateOption[]>([]);
  /** Where the section is: its map (null for a global section) and device, for template previews. */
  readonly place = signal<{ mapIndex: number | null; device: SectionDevice }>({ mapIndex: null, device: 'general' });

  readonly itemGraphics = signal<ItemGraphics | null>(null);

  /** The board drawn in this section, published by its editor; null while there is none. */
  readonly board = signal<DrawnBoard | null>(null);
  /** The graphics of what its board shows, as being edited; null where they are not known. */
  readonly boardGraphics = signal<BoardGraphics | null>(null);
  /** The styles in effect, as being edited, for previews and the board; null: none to draw with. */
  readonly graphicStyles = signal<EstilosGraficos | null>(null);
  /** The section's own `base_color` as being edited, with its formula calculated, for previews and the board; null: none, or not known. */
  readonly baseColor = signal<PlainColor | null>(null, { equal: sameColor });
  /** The colour of the background with that one, as `baseColor`; null: the one of the saved map. */
  readonly backgroundColor = signal<PlainColor | null>(null, { equal: sameColor });
  /** The wall zones to outline on the board, while their editor is open. */
  readonly shownZones = signal<readonly WallZone[]>([]);
  /** The zone being marked, for the board and for the bar shown meanwhile; null: none. */
  readonly zoneMarking = signal<ZoneMarking | null>(null);

  /** The section around this one, for the body of a map-section template. */
  outer: SectionContext | null = null;
  /** The section's own templates, published by their editor. */
  readonly ownLibrary = signal<SectionGraphicLibrary | null>(null);

  /** Where a generated graphic can be kept as a map template; null outside an adventure. */
  graphicLibrary(): SectionGraphicLibrary | null {
    return this.ownLibrary() ?? this.outer?.graphicLibrary() ?? null;
  }

  /** Whether nested editors with their own form hold something that cannot be saved (asked by the section's form). */
  readonly blockers = new Set<() => boolean>();

  /** The public templates picked from the search here: offered as those the section uses. */
  readonly pickedPublic = signal<readonly string[]>([]);

  pickPublic(id: string): void {
    this.pickedPublic.update(ids => ids.includes(id) ? ids : [...ids, id]);
  }

  /**
   * Set while the section is written for a draft. The nested editors save as usual, but one that writes into an object
   * of its own, which may not be in the model, calls `keep` with it first.
   */
  draft: SectionDraft | null = null;

  /** What nested editors that keep their own unsaved copy (a map-section template's body) do first when the section is saved. */
  readonly beforeSave = new Set<() => void>();

  /** Shows the section's Save and Cancel buttons, for an edit made in a nested editor that has its own form. */
  markEdited: () => void = () => undefined;

  /** True while the section editor holds changes that are not saved. */
  hasUnsavedChanges: () => boolean = () => false;

  /** Inside the editor of a template: what it changes in the options (its inner templates; see `withInner`). */
  private inner: InnerOptions | null = null;

  /** The templates of one type that values in this section can use. */
  templatesOfKind(...kinds: string[]): TemplateOption[] {
    const saved = this.templateOptions();
    const unsaved = this.graphicLibrary()?.unsaved() ?? [];
    const options = unsaved.length === 0 ? saved : [...saved, ...unsaved];
    return (this.inner?.offered(options) ?? options).filter(option => option.kind !== null && kinds.includes(option.kind));
  }

  /**
   * The same section for the editors nested in a template's editor, with the options `inner` gives. Everything else is
   * this context's (read through it, so later changes are seen).
   */
  withInner(inner: InnerOptions): SectionContext {
    const child = Object.create(this) as SectionContext;
    child.inner = inner;
    return child;
  }
}
