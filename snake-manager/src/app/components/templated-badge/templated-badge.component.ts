import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TemplateUse } from 'src/app/models/templateUse';
import { isRecord } from 'src/app/utils';

/**
 * Marks a field whose value comes from a template where the editor does not offer templates: the field is shown
 * read-only and the value is saved unchanged.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-templated-badge',
  template: `<span class="badge text-bg-info templated-badge" [title]="title()">Set by template{{ names() }}</span>`
})
export class TemplatedBadgeComponent {
  /** The raw value: a template use, or a value holding template uses (for example a quantity with a templated bound). */
  readonly value = input.required<unknown>();

  /** The names of the templates the value uses, after the label. */
  readonly names = computed(() => {
    const names = [...new Set(templateNames(this.value()))];
    return names.length === 0 ? '' : ' ' + names.map(name => `"${name}"`).join(', ');
  });

  readonly title = computed(() => `Saved unchanged: ${JSON.stringify(this.value())}`);
}

/** The names of the template uses in the value, outermost first. */
function templateNames(value: unknown): string[] {
  const name = TemplateUse.fromConfiguration(value)?.name ?? null;
  if (name !== null) {
    return [name];
  }
  const children = Array.isArray(value) ? value : isRecord(value) ? Object.values(value) : [];
  return children.flatMap(templateNames);
}
