import { ChangeDetectionStrategy, Component, computed, forwardRef, input, output, signal } from '@angular/core';
import { TemplateDefinition, TemplateParameter, applyParameters, extractParameters, kindLabel, leafPaths, pathText } from 'src/app/models/templateLibrary';
import { TemplateBodyComponent } from '../template-body/template-body.component';

/** What is edited of a definition: the type editor's value, and the parameters put back on save. */
interface DefinitionState {
  body: { kind: string; value: unknown };
  value: unknown;
  parameters: TemplateParameter[];
}

/**
 * A typed template's body, edited with its type's editor, and the parts of it that are parameters. Writes the
 * definition's value in place and emits `changed`.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [forwardRef(() => TemplateBodyComponent)],
  selector: 'app-template-definition-editor',
  templateUrl: './template-definition-editor.component.html'
})
export class TemplateDefinitionEditorComponent {
  readonly definition = input.required<TemplateDefinition>();
  readonly key = input.required<string>();
  readonly changed = output<void>();
  readonly kindLabel = kindLabel;

  private readonly revision = signal(0);
  /** Read once per definition. */
  readonly state = computed((): DefinitionState => {
    const definition = this.definition();
    const { value, parameters } = extractParameters(definition.value);
    return { body: { kind: definition.kind ?? '', value }, value, parameters };
  });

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

  private write(): void {
    const state = this.state();
    this.definition().value = applyParameters(state.value, state.parameters);
    this.revision.update(n => n + 1);
    this.changed.emit();
  }
}
