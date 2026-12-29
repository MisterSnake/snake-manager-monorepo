import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { asRecord, isEditableExpression, isRecord, isTemplateUse, num, str } from 'src/app/utils';
import { fieldMoment } from 'src/app/models/engineVariables';
import { NumericValueComponent } from '../numeric-value/numeric-value.component';
import { SectionContext } from '../section-parameters/section-context';
import { TemplatePreviewComponent } from '../template-preview/template-preview.component';
import { referenceTo } from 'src/app/models/templateUse';
import { optionKey } from 'src/app/variables/template-registry';

export type ValueKind = 'number' | 'quantity' | 'axis_position';
type Mode = 'unset' | 'exact' | 'range' | 'template' | 'raw';

const RANGE_KEYS: Readonly<Record<ValueKind, [string, string] | null>> = {
  number: null, quantity: ['min', 'max'], axis_position: ['from', 'to']
};

/**
 * A number (or a variable or calculation), quantity or axis position that may also come from a template of that type (`{template: 'zone'}`), so it can
 * be defined differently per device: a template with the same name in the desktop and mobile sections.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TemplatePreviewComponent, NumericValueComponent],
  selector: 'app-templatable-value',
  templateUrl: './templatable-value.component.html'
})
export class TemplatableValueComponent {
  readonly value = input.required<unknown>();
  readonly valueKind = input.required<ValueKind>();
  readonly key = input.required<string>();
  readonly label = input('');
  readonly valueChange = output<unknown>();

  /** Positions and amounts are read when the items are placed. */
  readonly moment = fieldMoment('fruit_list');

  private readonly context = inject(SectionContext, { optional: true });
  readonly rangeKeys = computed(() => RANGE_KEYS[this.valueKind()]);
  /** Positions and quantities are never negative; a Number template can be, since it can be an action's amount or an item's effect. */
  readonly min = computed(() => this.valueKind() === 'number' ? null : 0);
  readonly options = computed(() => this.context?.templatesOfKind(this.valueKind()) ?? []);

  readonly mode = computed((): Mode => {
    const value = this.value();
    if (value === undefined || value === null) {
      return 'unset';
    }
    if (typeof value === 'number' || isEditableExpression(value)) {
      return 'exact';
    }
    if (isTemplateUse(value)) {
      return plainUse(value) !== null ? 'template' : 'raw';
    }
    return isRecord(value) && this.rangeKeys() !== null ? 'range' : 'raw';
  });
  readonly exact = computed(() => num(this.value()));
  /** The template it is based on (a local or an inner one, by name); null when it is not. */
  readonly chosen = computed(() => plainUse(this.value()));
  readonly chosenKey = computed(() => { const chosen = this.chosen(); return chosen === null ? null : optionKey(chosen); });
  readonly localOptions = computed(() => this.options().filter(option => option.source === undefined));
  readonly innerOptions = computed(() => this.options().filter(option => option.source === 'inner'));
  readonly optionKey = optionKey;

  rangeEnd(index: 0 | 1): number | null {
    const keys = this.rangeKeys();
    return keys === null ? null : num(asRecord(this.value())[keys[index]]);
  }

  /** A range end as saved: a number, a variable or a calculation. */
  rangeValue(index: 0 | 1): unknown {
    const keys = this.rangeKeys();
    return keys === null ? null : asRecord(this.value())[keys[index]] ?? null;
  }

  /** The exact value's variable or calculation; null goes back to a number. */
  setExactExpression(value: unknown): void {
    this.valueChange.emit(value ?? 0);
  }

  setRangeExpression(index: 0 | 1, value: unknown): void {
    const keys = this.rangeKeys();
    if (keys !== null) {
      this.valueChange.emit({ ...asRecord(this.value()), [keys[index]]: value ?? 0 });
    }
  }

  setMode(mode: string): void {
    const keys = this.rangeKeys();
    switch (mode) {
      case 'unset': this.valueChange.emit(undefined); break;
      case 'exact': this.valueChange.emit(this.rangeValue(0) ?? this.exact() ?? 0); break;
      case 'range': this.valueChange.emit(keys === null ? 0 : { [keys[0]]: isEditableExpression(this.value()) ? this.value() : this.exact() ?? 0 }); break;
      case 'template': {
        const option = this.options()[0];
        this.valueChange.emit(option === undefined ? { template: '' } : referenceTo(option));
        break;
      }
    }
  }

  /** A number typed is not accepted when it is below the minimum: the input shows the current value again. */
  setExact(input: HTMLInputElement): void {
    const value = Number(input.value);
    if (input.value.trim() !== '' && this.accepts(value)) {
      this.valueChange.emit(value);
    } else {
      input.value = String(this.exact() ?? '');
    }
  }

  setRangeEnd(index: 0 | 1, input: HTMLInputElement): void {
    const keys = this.rangeKeys();
    if (keys === null) {
      return;
    }
    const range = { ...asRecord(this.value()) };
    const value = Number(input.value);
    if (input.value.trim() === '') {
      delete range[keys[index]];
    } else if (this.accepts(value)) {
      range[keys[index]] = value;
    } else {
      input.value = String(this.rangeEnd(index) ?? '');
      return;
    }
    this.valueChange.emit(range);
  }

  private accepts(value: number): boolean {
    const min = this.min();
    return Number.isFinite(value) && (min === null || value >= min);
  }

  /** Bases it on the option of that key (an inner template is used with `inner_template`, a local one with `template`). */
  setTemplate(key: string): void {
    const option = this.options().find(o => optionKey(o) === key);
    if (option !== undefined) {
      this.valueChange.emit(referenceTo(option));
    }
  }
}

/** A value that is only a use of a local or inner template by name, with nothing else: {template: name} or {inner_template: name}. */
function plainUse(value: unknown): { name: string; source?: 'inner' } | null {
  const record = asRecord(value);
  if (Object.keys(record).length !== 1) {
    return null;
  }
  const local = str(record['template']);
  const inner = str(record['inner_template']);
  return local !== null ? { name: local } : inner !== null ? { name: inner, source: 'inner' } : null;
}
