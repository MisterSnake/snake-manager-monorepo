import { Injectable, signal } from '@angular/core';
import { InheritedStrategies } from 'src/app/models/failStrategy';
import { SectionParameters } from 'src/app/models/sectionParameters';
import { VariableSuggestion } from '../action-list/action-list.component';
import { SectionDevice } from 'src/app/engine/configuration-check';
import { TemplateOption } from 'src/app/variables/template-registry';

/** A section the game reads after another one, for a key the other leaves unset. */
export interface SectionFallback {
  /** How the editor names it, for example "the map's general section". */
  source: string;
  section: SectionParameters;
}

/** What the editor of a template changes in the options of the pickers nested in it (InnerTemplateScope). */
export interface InnerOptions {
  offered(options: readonly TemplateOption[]): TemplateOption[];
}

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

  /** The public templates picked from the search here: offered as those the section uses. */
  readonly pickedPublic = signal<readonly string[]>([]);

  pickPublic(id: string): void {
    this.pickedPublic.update(ids => ids.includes(id) ? ids : [...ids, id]);
  }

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
    const options = this.templateOptions();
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
