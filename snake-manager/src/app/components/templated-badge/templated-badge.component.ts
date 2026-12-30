import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { UserTemplateService } from 'src/app/services/user-template.service';
import { TemplateUse } from 'src/app/models/templateUse';
import { PublicTemplateService } from 'src/app/services/public-template.service';
import { containsEngineExpression, containsTemplateUse, isRecord } from 'src/app/utils';
import { describeValue } from './describe-value';

/**
 * Marks a field whose value comes from a template where the editor does not offer templates, from a calculation, or
 * that the editor cannot read: the field is shown read-only and the value is saved unchanged.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-templated-badge',
  template: `<span class="badge text-bg-info templated-badge" [title]="title()">{{ label() }}</span>
    @if (clearable() === 'always' || clearable() && (calculated() || graphic())) {
      <button type="button" class="btn btn-outline-secondary btn-sm ms-2 clear-kept" title="Leave this value not defined" [disabled]="disabled()" (click)="cleared.emit()">Clear</button>
    }`
})
export class TemplatedBadgeComponent {
  /** The raw value: a template use, or a value holding template uses (for example a quantity with a templated bound). */
  readonly value = input.required<unknown>();

  /** Offers "Clear" for a calculation, or for any value; the host leaves the field not defined. */
  readonly clearable = input<boolean | 'always'>(false);
  readonly cleared = output<void>();
  /** Keeps "Clear" from being used for now. */
  readonly disabled = input(false);
  /** A graphic set by name, by hand or by a template use the editor cannot read: its content is not shown, and it can be cleared. */
  readonly graphic = input(false);

  /** True when the value holds an engine variable or a calculation and no template. */
  readonly calculated = computed(() => !containsTemplateUse(this.value()) && containsEngineExpression(this.value()));

  private readonly library = inject(UserTemplateService);

  private readonly publicTemplates = inject(PublicTemplateService);

  /** The names of the templates the value uses, after the label. */
  readonly names = computed(() => {
    // a library template is referred to by id
    const names = [...new Set(templateNames(this.value()).map(name =>
      this.library.templates().find(template => template._id === name)?.name
        ?? this.publicTemplates.known().get(name)?.template_name ?? name))];
    return names.length === 0 ? '' : ' ' + names.map(name => `"${name}"`).join(', ');
  });

  /** A value the editor cannot read but that uses no template is kept the same way, under another label. */
  readonly label = computed(() => {
    if (this.graphic() && TemplateUse.fromConfiguration(this.value()) === null) {
      return typeof this.value() === 'string' ? `Set by name "${this.value() as string}"` : 'Written by hand';
    }
    if (this.calculated()) {
      return `Set by a calculation: ${describeValue(this.value())}`;
    }
    return templateNames(this.value()).length === 0 && TemplateUse.fromConfiguration(this.value()) === null
      ? 'Saved unchanged' : `Set by template${this.names()}`;
  });

  readonly title = computed(() => this.graphic() ? 'Saved unchanged' : `Saved unchanged: ${JSON.stringify(this.value())}`);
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
