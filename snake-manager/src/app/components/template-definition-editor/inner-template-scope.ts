import { Injectable, inject, signal } from '@angular/core';
import { TemplateDefinition, reachedInnerTemplates } from 'src/app/models/templateLibrary';
import { TemplateOption } from 'src/app/variables/template-registry';

/**
 * The template whose body or inner template is being edited (the container), for the pickers nested in it: they offer
 * its inner templates, and only there. Provided by each TemplateDefinitionEditorComponent.
 */
@Injectable()
export class InnerTemplateScope {
  /** The scope of the container's editor, for an inner template's editor. */
  private readonly parent = inject(InnerTemplateScope, { skipSelf: true, optional: true });
  /** The template that holds the inner templates; null outside any. */
  readonly container = signal<TemplateDefinition | null>(null);
  /** The inner template being edited, which is not offered to itself; null for the container's body. */
  readonly editing = signal<TemplateDefinition | null>(null);
  /** Bumped when the container's inner templates change (they are edited in place). */
  readonly revision = signal(0);

  /** Sets what is edited: a container's body, or one of the inner templates of the enclosing editor's container. */
  edit(definition: TemplateDefinition): void {
    if (definition.isInner) {
      this.container.set(this.parent?.container() ?? null);
      this.editing.set(definition);
    } else {
      this.container.set(definition);
      this.editing.set(null);
    }
  }

  /** The inner templates the container's body and its inner templates can use here. */
  options(): TemplateOption[] {
    this.revision();
    this.parent?.revision();
    const container = this.container();
    if (container === null) {
      return [];
    }
    const invalid = container.inner.invalid();
    return container.inner.definitions
      .filter(definition => definition.readable && !invalid.has(definition) && definition !== this.editing())
      .map(definition => ({
        name: definition.name, kind: definition.kind, parameters: definition.parameters, perDevice: false, source: 'inner',
        content: {
          body: definition.value, info: definition.parameterInfo,
          inner: reachedInnerTemplates(container, definition).map(sibling => sibling.getSnakeParams())
        }
      }));
  }

  /**
   * What a picker inside the container offers, from what the place offers: not the container itself (a local template
   * of its name), and its inner templates.
   */
  offered(options: readonly TemplateOption[]): TemplateOption[] {
    const container = this.container();
    return [
      ...options.filter(option => container === null || option.source !== undefined || option.name !== container.name),
      ...this.options()
    ];
  }

  /** Tells the pickers that the container's inner templates changed. */
  changed(): void {
    this.revision.update(n => n + 1);
    this.parent?.changed();
  }

  private readonly reloadCount = signal(0);

  /** Read by the editors of the container's body and inner templates: they read their value again when it changes. */
  reloads(): number {
    return this.reloadCount() + (this.parent?.reloads() ?? 0);
  }

  /** The values of the container and its inner templates were changed from outside their editors (a rename). */
  reload(): void {
    this.reloadCount.update(n => n + 1);
  }
}
