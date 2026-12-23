import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { UserTemplateService } from 'src/app/services/user-template.service';
import { TemplateUse, referenceForm } from 'src/app/models/templateUse';
import { PublicTemplateService } from 'src/app/services/public-template.service';
import { PublicTemplateSearchComponent } from '../public-template-search/public-template-search.component';
import { TemplateOption, missingTemplateLabel, optionKey } from 'src/app/variables/template-registry';
import { UserTemplateType } from 'src/app/models/userTemplate';
import { isGraphicKind } from 'src/app/models/templateLibrary';
import { GraphicPreviewComponent } from '../graphic-preview/graphic-preview.component';
import { PublicGraphicComponent } from '../public-graphic/public-graphic.component';
import { TemplatePreviewComponent } from '../template-preview/template-preview.component';

/** A typed field value: a number, true or false, a list or object written as JSON, or else text; empty is none. */
export function parseFieldValue(text: string): unknown {
  const trimmed = text.trim();
  if (trimmed === '') {
    return undefined;
  }
  if (trimmed === 'true' || trimmed === 'false') {
    return trimmed === 'true';
  }
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      return JSON.parse(trimmed) as unknown;
    } catch {
      return trimmed;
    }
  }
  return trimmed;
}

export function formatFieldValue(value: unknown): string {
  return value === undefined ? '' : typeof value === 'string' ? value : JSON.stringify(value);
}

/**
 * Edits a value based on a template, in place: which template (among those of its type visible from here), a field per
 * parameter of that template (empty: its default), and top-level overrides. Shows what it resolves to. For a graphic,
 * the templates are shown drawn, and only the template is chosen (`graphic-slot` has its parameters).
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GraphicPreviewComponent, PublicGraphicComponent, PublicTemplateSearchComponent, TemplatePreviewComponent],
  selector: 'app-template-use-editor',
  templateUrl: './template-use-editor.component.html'
})
export class TemplateUseEditorComponent {
  readonly use = input.required<TemplateUse>();
  readonly options = input.required<readonly TemplateOption[]>();
  /** Prefix of the element ids. */
  readonly key = input.required<string>();
  /** The templates' type, for the preview. */
  readonly kind = input<string | null>(null);
  /** The top-level keys that can be overridden; none: overrides are not offered. */
  readonly overrideKeys = input<readonly string[]>([]);
  readonly changed = output<void>();
  /** The label of a button that stops using the template (null: no button); it emits `removed`. */
  readonly removeLabel = input<string | null>(null);
  /** What the value keeps once it stops using the template, shown when hovering the button. */
  readonly removeHint = input('');
  readonly removed = output<void>();

  /** Bumped on every edit (the use is edited in place). */
  private readonly revision = signal(0);
  readonly snapshot = computed(() => { this.revision(); return this.use().getSnakeParams(); });
  readonly name = computed(() => { this.revision(); return this.use().name; });
  private readonly library = inject(UserTemplateService);
  private readonly publicTemplates = inject(PublicTemplateService);
  readonly source = computed(() => { this.revision(); return this.use().source; });
  readonly selected = computed(() => this.options().find(option => option.name === this.name() && (option.source ?? null) === this.source()) ?? null);
  readonly missing = computed(() => this.name() !== null && this.selected() === null);
  readonly publicOptions = computed(() => this.options().filter(option => option.source === 'public'));
  readonly localOptions = computed(() => this.options().filter(option => option.source === undefined));
  readonly userOptions = computed(() => this.options().filter(option => option.source === 'user'));
  readonly innerOptions = computed(() => this.options().filter(option => option.source === 'inner'));
  readonly selectedKey = computed(() => {
    const option = this.selected();
    return option === null ? null : optionKey(option);
  });
  readonly optionKey = optionKey;
  readonly graphic = computed(() => isGraphicKind(this.kind()));
  /** The graphics to choose from, by where they are kept. */
  readonly graphicGroups = computed(() => [
    { label: 'Public templates', options: this.publicOptions() }, { label: 'Adventure templates', options: this.localOptions() },
    { label: 'My templates', options: this.userOptions() }, { label: 'Inner templates', options: this.innerOptions() }
  ].filter(group => group.options.length > 0));
  /** How a selection that is not among the options is shown. */
  readonly missingLabel = computed(() =>
    missingTemplateLabel({ name: this.name(), source: this.source() }, this.library.templates(), this.publicTemplates.known()));
  readonly overrides = computed(() => { this.revision(); return Object.entries(this.use().overrides); });
  readonly freeOverrideKeys = computed(() => { this.revision(); return this.overrideKeys().filter(key => !(key in this.use().overrides)); });
  readonly format = formatFieldValue;

  parameterValue(name: string): string {
    this.revision();
    return formatFieldValue(this.use().parameters[name]);
  }

  setTemplate(key: string): void {
    const option = this.options().find(o => optionKey(o) === key);
    if (option !== undefined) {
      this.apply(option);
    }
  }

  /** Bases the value on a template, an option of the list or one found by the search. */
  apply(option: TemplateOption): void {
    const use = this.use();
    use.name = option.name;
    use.form = referenceForm(option.source);
    // parameters of another template mean nothing here
    const parameters = option.parameters.map(parameter => parameter.name);
    use.parameters = Object.fromEntries(Object.entries(use.parameters).filter(([key]) => parameters.includes(key)));
    this.edited();
  }

  setParameter(name: string, text: string): void {
    const use = this.use();
    const value = parseFieldValue(text);
    if (value === undefined) {
      delete use.parameters[name];
    } else {
      use.parameters[name] = value;
      use.withParameters = true;
    }
    if (Object.keys(use.parameters).length === 0 && value === undefined) {
      use.withParameters = false;
    }
    this.edited();
  }

  setOverride(key: string, text: string): void {
    const value = parseFieldValue(text);
    if (value === undefined) {
      delete this.use().overrides[key];
    } else {
      this.use().overrides[key] = value;
    }
    this.edited();
  }

  addOverride(key: string, text: string): void {
    if (key !== '' && parseFieldValue(text) !== undefined) {
      this.setOverride(key, text);
    }
  }

  removeOverride(key: string): void {
    delete this.use().overrides[key];
    this.edited();
  }

  /** The type to search public templates of; null for types that cannot be published. */
  readonly publicType = computed(() => {
    const kind = this.kind();
    return kind === 'fruit_item' || kind === 'fail_strategy_list' || isGraphicKind(kind) ? kind as UserTemplateType : null;
  });

  private edited(): void {
    this.revision.update(n => n + 1);
    this.changed.emit();
  }
}
