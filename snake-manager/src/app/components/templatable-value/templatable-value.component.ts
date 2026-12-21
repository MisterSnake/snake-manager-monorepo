import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { asRecord, containsEngineExpression, isRecord, isTemplateUse, num, str } from 'src/app/utils';
import { SectionContext } from '../section-parameters/section-context';
import { TemplatePreviewComponent } from '../template-preview/template-preview.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';

export type ValueKind = 'number' | 'quantity' | 'axis_position';
type Mode = 'unset' | 'exact' | 'range' | 'template' | 'calculation' | 'raw';

const RANGE_KEYS: Readonly<Record<ValueKind, [string, string] | null>> = {
  number: null, quantity: ['min', 'max'], axis_position: ['from', 'to']
};

/**
 * A number, quantity or axis position that may also come from a template of that type (`{template: 'zone'}`), so it can
 * be defined differently per device: a template with the same name in the desktop and mobile sections.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TemplatePreviewComponent, TemplatedBadgeComponent],
  selector: 'app-templatable-value',
  templateUrl: './templatable-value.component.html'
})
export class TemplatableValueComponent {
  readonly value = input.required<unknown>();
  readonly valueKind = input.required<ValueKind>();
  readonly key = input.required<string>();
  readonly label = input('');
  readonly valueChange = output<unknown>();

  private readonly context = inject(SectionContext, { optional: true });
  readonly rangeKeys = computed(() => RANGE_KEYS[this.valueKind()]);
  readonly options = computed(() => this.context?.templatesOfKind(this.valueKind()) ?? []);

  readonly mode = computed((): Mode => {
    const value = this.value();
    if (value === undefined || value === null) {
      return 'unset';
    }
    if (typeof value === 'number') {
      return 'exact';
    }
    if (isTemplateUse(value)) {
      return typeof value['template'] === 'string' && Object.keys(value).length === 1 ? 'template' : 'raw';
    }
    if (containsEngineExpression(value)) {
      return 'calculation';
    }
    return isRecord(value) && this.rangeKeys() !== null ? 'range' : 'raw';
  });
  readonly exact = computed(() => num(this.value()));
  readonly templateName = computed(() => str(asRecord(this.value())['template']));

  rangeEnd(index: 0 | 1): number | null {
    const keys = this.rangeKeys();
    return keys === null ? null : num(asRecord(this.value())[keys[index]]);
  }

  setMode(mode: string): void {
    const keys = this.rangeKeys();
    switch (mode) {
      case 'unset': this.valueChange.emit(undefined); break;
      case 'exact': this.valueChange.emit(this.exact() ?? this.rangeEnd(0) ?? 0); break;
      case 'range': this.valueChange.emit(keys === null ? 0 : { [keys[0]]: this.exact() ?? 0 }); break;
      case 'template': this.valueChange.emit({ template: this.options()[0]?.name ?? '' }); break;
    }
  }

  setExact(text: string): void {
    const value = Number(text);
    if (text.trim() !== '' && Number.isFinite(value)) {
      this.valueChange.emit(value);
    }
  }

  setRangeEnd(index: 0 | 1, text: string): void {
    const keys = this.rangeKeys();
    if (keys === null) {
      return;
    }
    const range = { ...asRecord(this.value()) };
    const value = Number(text);
    if (text.trim() === '' || !Number.isFinite(value)) {
      delete range[keys[index]];
    } else {
      range[keys[index]] = value;
    }
    this.valueChange.emit(range);
  }

  setTemplate(name: string): void {
    this.valueChange.emit({ template: name });
  }
}
