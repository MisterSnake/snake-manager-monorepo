import { JsonPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, forwardRef, inject, input, output, signal, untracked } from '@angular/core';
import {
  TEMPLATE_KINDS, TemplateDefinition, TemplateLibrary, TemplateParameter, applyParameters, extractParameters, kindLabel, leafPaths, pathText
} from 'src/app/models/templateLibrary';
import { AdventureContext } from 'src/app/variables/adventure-context';
import { findTemplateUses } from 'src/app/variables/template-registry';
import { TemplateBodyComponent } from '../template-body/template-body.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { SectionContext } from '../section-parameters/section-context';

/** What the library edits for one definition: the type editor's value, and the parameters put back on save. */
interface DefinitionState {
  body: { kind: string; value: unknown };
  value: unknown;
  parameters: TemplateParameter[];
}

/** A new template's body before it is edited. */
function initialBody(kind: string): unknown {
  switch (kind) {
    case 'fail_strategy_list': case 'action_list': return [];
    case 'condition': return true;
    case 'number': case 'quantity': case 'axis_position': return 0;
    default: return {};
  }
}

/** Whether a body fits a value type, for "give it a type" (the schema checks the node types). */
type FitCheck = (kind: string, value: unknown) => boolean;

/**
 * A section's templates (`define_templates`): add one with a name and a type, edit its body with the type's editor and
 * mark fields as parameters; rename or remove it (its uses are listed first, and renamed on save). Untyped templates are
 * kept read-only and can be given a type their body fits. Edits the library in place.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JsonPipe, forwardRef(() => TemplateBodyComponent), TemplatedBadgeComponent],
  selector: 'app-template-library',
  templateUrl: './template-library.component.html'
})
export class TemplateLibraryComponent {
  readonly library = input.required<TemplateLibrary>();
  readonly key = input.required<string>();
  readonly changed = output<void>();

  private readonly adventure = inject(AdventureContext, { optional: true });
  private readonly section = inject(SectionContext, { optional: true });
  readonly kinds = TEMPLATE_KINDS;
  readonly kindLabel = kindLabel;

  private readonly revision = signal(0);
  readonly definitions = computed(() => { this.revision(); return [...this.library().definitions]; });
  readonly invalid = computed(() => { this.revision(); return this.library().invalid(); });
  private states = new WeakMap<TemplateDefinition, DefinitionState>();
  /** Checks bodies against the engine's schema, once loaded. */
  private readonly fits = signal<FitCheck | null>(null);

  constructor() {
    effect(() => {
      this.library();
      untracked(() => { this.states = new WeakMap(); });
    });
  }

  state(definition: TemplateDefinition): DefinitionState {
    let state = this.states.get(definition);
    if (state === undefined) {
      const { value, parameters } = extractParameters(definition.value);
      state = { body: { kind: definition.kind ?? '', value }, value, parameters };
      this.states.set(definition, state);
    }
    return state;
  }

  /** The fields that can be made parameters: the body's plain fields not already parameters. */
  freeFields(definition: TemplateDefinition): { text: string; index: number }[] {
    this.revision();
    const state = this.state(definition);
    const taken = new Set(state.parameters.map(parameter => pathText(parameter.path)));
    return leafPaths(state.value).map((path, index) => ({ path, index }))
      .filter(field => !taken.has(pathText(field.path)))
      .map(field => ({ text: this.fieldText(definition, field.path), index: field.index }));
  }

  /** A field of the body as the author reads it: its keys, or "The whole condition" (by type) for the body itself. */
  fieldText(definition: TemplateDefinition, path: readonly (string | number)[]): string {
    return path.length === 0 ? `The whole ${kindLabel(definition.kind).toLowerCase()}` : pathText(path);
  }

  /** The parameter that is the whole body, if any: the editor then shows its default (or a value that is not saved). */
  wholeParameter(definition: TemplateDefinition): TemplateParameter | null {
    this.revision();
    return this.state(definition).parameters.find(parameter => parameter.path.length === 0) ?? null;
  }

  /** The types an untyped template's body fits. */
  fittingKinds(definition: TemplateDefinition): string[] {
    this.loadFits();
    const fits = this.fits();
    return fits === null ? [] : TEMPLATE_KINDS.map(k => k.kind).filter(kind => fits(kind, definition.value));
  }

  private fitsRequested = false;

  /** Loads the schema check on first need (an untyped template is shown). */
  private loadFits(): void {
    if (this.fitsRequested || this.adventure === null) {
      return;
    }
    this.fitsRequested = true;
    void this.adventure.tools().then(tools => {
      if (tools !== null) {
        this.fits.set((kind, value) => kind === 'number'
          ? typeof value === 'number'
          : tools.validator.hasDefinition(kind) && tools.validator.validate(kind, value, { partial: true }).length === 0);
      }
    });
  }

  add(name: string, kind: string): void {
    this.library().definitions.push(TemplateDefinition.create(name.trim(), kind, initialBody(kind)));
    this.edited();
  }

  rename(definition: TemplateDefinition, input: HTMLInputElement): void {
    const name = input.value.trim();
    const uses = this.uses(definition.name);
    if (uses.length > 0 && name !== definition.name &&
      !confirm(`Rename "${definition.name}" to "${name}"? Its uses are renamed too when the section is saved:\n${uses.join('\n')}`)) {
      input.value = definition.name;
      return;
    }
    definition.name = name;
    this.edited();
  }

  remove(definition: TemplateDefinition): void {
    const uses = this.uses(definition.name);
    const message = uses.length > 0
      ? `Remove "${definition.name}"? These uses would no longer find it:\n${uses.join('\n')}`
      : `Remove "${definition.name}"?`;
    if (confirm(message)) {
      this.library().definitions = this.library().definitions.filter(d => d !== definition);
      this.edited();
    }
  }

  giveType(definition: TemplateDefinition, kind: string): void {
    if (kind !== '') {
      definition.kind = kind;
      this.states.delete(definition);
      this.edited();
    }
  }

  bodyChanged(definition: TemplateDefinition, value: unknown): void {
    const state = this.state(definition);
    state.value = value;
    this.write(definition);
  }

  addParameter(definition: TemplateDefinition, fieldIndex: string, name: string): void {
    const state = this.state(definition);
    const path = leafPaths(state.value)[Number(fieldIndex)];
    if (path === undefined || name.trim() === '') {
      return;
    }
    state.parameters = [...state.parameters, { path, name: name.trim(), hasDefault: true, extra: {} }];
    this.write(definition);
  }

  setParameterName(definition: TemplateDefinition, parameter: TemplateParameter, name: string): void {
    if (name.trim() !== '') {
      parameter.name = name.trim();
      this.write(definition);
    }
  }

  setParameterDefault(definition: TemplateDefinition, parameter: TemplateParameter, hasDefault: boolean): void {
    parameter.hasDefault = hasDefault;
    this.write(definition);
  }

  removeParameter(definition: TemplateDefinition, parameter: TemplateParameter): void {
    const state = this.state(definition);
    state.parameters = state.parameters.filter(p => p !== parameter);
    this.write(definition);
  }

  /** Where the saved template of that name (defined in this section) is used. */
  uses(name: string): string[] {
    const place = this.section?.place() ?? { mapIndex: null, device: 'general' as const };
    return this.adventure === null ? [] : findTemplateUses(this.adventure.configuration(), name, place.mapIndex, place.device);
  }

  private write(definition: TemplateDefinition): void {
    const state = this.state(definition);
    definition.value = applyParameters(state.value, state.parameters);
    this.edited();
  }

  private edited(): void {
    this.revision.update(n => n + 1);
    this.changed.emit();
  }
}
