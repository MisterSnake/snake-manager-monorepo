import { ChangeDetectionStrategy, Component, computed, effect, forwardRef, inject, input, output, signal, untracked } from '@angular/core';
import {
  TemplateDefinition, TemplateParameter, applyParameters, extractParameters, innerTemplateKinds, kindLabel, leafPaths, pathText
} from 'src/app/models/templateLibrary';
import { TemplateBodyComponent } from '../template-body/template-body.component';
import { TemplateLibraryComponent } from '../template-library/template-library.component';
import { SectionContext } from '../section-parameters/section-context';
import { InnerTemplateScope } from './inner-template-scope';

/** What is edited of a definition: the type editor's value, and the parameters put back on save. */
interface DefinitionState {
  body: { kind: string; value: unknown };
  value: unknown;
  parameters: TemplateParameter[];
}

/**
 * A typed template's body, edited with its type's editor, the parts of it that are parameters, and its inner templates
 * (not for an inner template, which holds none, nor for a type whose body cannot use them: `innerTemplateKinds`). Writes
 * the definition's value in place and emits `changed`. The pickers nested in it also offer the container's inner
 * templates (InnerTemplateScope, through a SectionContext of its own that adds them).
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [forwardRef(() => TemplateBodyComponent), forwardRef(() => TemplateLibraryComponent)],
  selector: 'app-template-definition-editor',
  templateUrl: './template-definition-editor.component.html',
  providers: [
    InnerTemplateScope,
    {
      provide: SectionContext,
      useFactory: () => inject(SectionContext, { skipSelf: true, optional: true })?.withInner(inject(InnerTemplateScope)) ?? null
    }
  ]
})
export class TemplateDefinitionEditorComponent {
  readonly definition = input.required<TemplateDefinition>();
  readonly key = input.required<string>();
  /** Whether its inner templates are offered (false where they cannot be edited). */
  readonly innerTemplates = input(true);
  readonly changed = output<void>();
  readonly kindLabel = kindLabel;
  readonly scope = inject(InnerTemplateScope);

  private readonly revision = signal(0);
  /** Read once per definition, and again when an inner template is renamed (its uses in the body change). */
  readonly state = computed((): DefinitionState => {
    const definition = this.definition();
    this.scope.reloads();
    const { value, parameters } = extractParameters(definition.value);
    return { body: { kind: definition.kind ?? '', value }, value, parameters };
  });

  /** The inner template list is shown; it starts open when the template holds some. */
  readonly innerOpen = signal(false);
  readonly innerCount = computed(() => { this.revision(); this.scope.revision(); return this.definition().inner.definitions.length; });
  /** The types of inner template its body can use; none for a type whose body is one value. */
  readonly innerKinds = computed(() => innerTemplateKinds(this.definition().kind));
  /**
   * The inner template list is shown where its body can use some, or while it holds some (they stay editable, and
   * removable, but no other can be added).
   */
  readonly showInner = computed(() => this.innerTemplates() && !this.definition().isInner && (this.innerKinds().length > 0 || this.innerCount() > 0));

  constructor() {
    effect(() => {
      const definition = this.definition();
      untracked(() => {
        this.scope.edit(definition);
        this.innerOpen.set(definition.inner.definitions.length > 0);
      });
    });
  }

  /** The fields that can be made parameters: the body's plain fields not already parameters. */
  freeFields(): { text: string; index: number }[] {
    this.revision();
    const state = this.state();
    const taken = new Set(state.parameters.map(parameter => pathText(parameter.path)));
    return leafPaths(state.value).map((path, index) => ({ path, index }))
      .filter(field => !taken.has(pathText(field.path)))
      .map(field => ({ text: this.fieldText(field.path), index: field.index }));
  }

  /** A field of the body as the author reads it: its keys, or "The whole condition" (by type) for the body itself. */
  fieldText(path: readonly (string | number)[]): string {
    return path.length === 0 ? `The whole ${kindLabel(this.definition().kind).toLowerCase()}` : pathText(path);
  }

  /** The parameter that is the whole body, if any: the editor then shows its default (or a value that is not saved). */
  wholeParameter(): TemplateParameter | null {
    this.revision();
    return this.state().parameters.find(parameter => parameter.path.length === 0) ?? null;
  }

  bodyChanged(value: unknown): void {
    this.state().value = value;
    this.write();
  }

  addParameter(fieldIndex: string, name: string): void {
    const state = this.state();
    const path = leafPaths(state.value)[Number(fieldIndex)];
    if (path === undefined || name.trim() === '') {
      return;
    }
    state.parameters = [...state.parameters, { path, name: name.trim(), hasDefault: true, extra: {} }];
    this.write();
  }

  setParameterName(parameter: TemplateParameter, name: string): void {
    if (name.trim() !== '') {
      parameter.name = name.trim();
      this.write();
    }
  }

  setParameterDefault(parameter: TemplateParameter, hasDefault: boolean): void {
    parameter.hasDefault = hasDefault;
    this.write();
  }

  removeParameter(parameter: TemplateParameter): void {
    const state = this.state();
    state.parameters = state.parameters.filter(p => p !== parameter);
    this.write();
  }

  /** An inner template was added, edited, renamed or removed. */
  innerChanged(): void {
    this.scope.changed();
    this.revision.update(n => n + 1);
    this.changed.emit();
  }

  private write(): void {
    const state = this.state();
    this.definition().value = applyParameters(state.value, state.parameters);
    this.revision.update(n => n + 1);
    this.changed.emit();
  }
}
