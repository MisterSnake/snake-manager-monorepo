import {
  ChangeDetectionStrategy, Component, ElementRef, computed, effect, forwardRef, inject, input, output, signal, untracked, viewChild
} from '@angular/core';
import {
  TemplateDefinition, TemplateParameter, applyParameters, extractParameters, innerTemplateKinds, isGraphicKind, isGraphicPartKind, kindLabel, pathText,
  reachedInnerTemplates, valueAt
} from 'src/app/models/templateLibrary';
import { fieldLabel, fieldPathAt } from 'src/app/models/parameterFields';
import { formatFieldValue } from '../template-use-editor/template-use-editor.component';
import { GraphicViewComponent } from '../graphic-view/graphic-view.component';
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
 * A graphic cannot be edited: its description, preview and parameters are shown instead.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GraphicViewComponent, forwardRef(() => TemplateBodyComponent), forwardRef(() => TemplateLibraryComponent)],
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

  readonly graphic = computed(() => isGraphicKind(this.definition().kind));
  /** A part of a graphic, inside the template that holds the graphic: there is nothing to show of it alone. */
  readonly graphicPart = computed(() => isGraphicPartKind(this.definition().kind));
  /** The inner templates a graphic uses: its own, or the container's when it is an inner template itself. */
  readonly graphicInner = computed((): unknown[] => {
    this.scope.revision();
    const definition = this.definition();
    const container = this.scope.container();
    return !definition.isInner ? definition.inner.validValues()
      : container === null ? [] : reachedInnerTemplates(container, definition).map(sibling => sibling.getSnakeParams());
  });

  setDescription(text: string): void {
    this.definition().description = text;
    this.changed.emit();
  }

  /** The inner template list is shown; it starts open when the template holds some. */
  readonly innerOpen = signal(false);
  readonly innerCount = computed(() => { this.revision(); this.scope.revision(); return this.definition().inner.definitions.length; });
  /** The types of inner template its body can use; none for a type whose body is one value. */
  readonly innerKinds = computed(() => innerTemplateKinds(this.definition().kind));
  /**
   * The inner template list is shown where its body can use some, or while it holds some (they stay editable, and
   * removable, but no other can be added).
   */
  readonly showInner = computed(() => this.innerTemplates() && !this.graphic() && !this.definition().isInner && (this.innerKinds().length > 0 || this.innerCount() > 0));

  constructor() {
    effect(() => {
      const definition = this.definition();
      untracked(() => {
        this.scope.edit(definition);
        this.innerOpen.set(definition.inner.definitions.length > 0);
      });
    });
    // while picking, a click in the body chooses the marked field under it; no click there reaches the form
    effect(onCleanup => {
      const area = this.bodyArea()?.nativeElement;
      if (!this.picking() || area === undefined) {
        return;
      }
      let chosen: Element | null = null;
      const block = (event: Event) => { event.preventDefault(); event.stopPropagation(); };
      const pick = (event: Event) => {
        block(event);
        const path = fieldPathAt(event.target, area);
        if (path !== null) {
          // the chosen field stays highlighted until another is chosen or picking ends
          chosen?.classList.remove('param-picked');
          chosen = event.target instanceof Element ? event.target.closest('[data-param-field]') : null;
          chosen?.classList.add('param-picked');
          this.picked.set(path);
        }
      };
      area.addEventListener('mousedown', block, true);
      area.addEventListener('click', pick, true);
      onCleanup(() => {
        chosen?.classList.remove('param-picked');
        area.removeEventListener('mousedown', block, true);
        area.removeEventListener('click', pick, true);
      });
    });
  }

  /** A field of the body as the author reads it: the editors' names, or "The whole condition" (by type) for the body itself. */
  fieldText(path: readonly (string | number)[]): string {
    return fieldLabel(this.state().value, path, this.definition().kind);
  }

  readonly pathText = pathText;

  /** Picking a field in the form: a click on a marked field (`data-param-field`) chooses it, and nothing else reacts. */
  readonly picking = signal(false);
  /** The field chosen while picking. */
  readonly picked = signal<(string | number)[] | null>(null);
  private readonly bodyArea = viewChild<ElementRef<HTMLElement>>('bodyArea');

  startPicking(): void {
    this.picked.set(null);
    this.picking.set(true);
  }

  stopPicking(): void {
    this.picking.set(false);
    this.picked.set(null);
  }

  /** The chosen field: its name, its value now (null: not set), and whether it is a parameter already. */
  pickedField(): { text: string; place: string; value: string | null; taken: boolean } | null {
    this.revision();
    const path = this.picked();
    if (path === null) {
      return null;
    }
    const value = valueAt(this.state().value, path);
    return {
      text: this.fieldText(path),
      place: pathText(path),
      value: value === undefined ? null : formatFieldValue(value),
      taken: this.state().parameters.some(parameter => pathText(parameter.path) === pathText(path))
    };
  }

  /** Makes the chosen field a parameter, its value now as its default (none while it is not set). */
  addPicked(name: string): void {
    const path = this.picked();
    if (path === null || name.trim() === '') {
      return;
    }
    const state = this.state();
    const hasDefault = valueAt(state.value, path) !== undefined;
    state.parameters = [...state.parameters, { path, name: name.trim(), hasDefault, extra: {} }];
    this.stopPicking();
    this.write();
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
