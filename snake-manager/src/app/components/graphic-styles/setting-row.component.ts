import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { VariablesMotor } from '../../engine/snake-engine';
import { ColorSource, PLACE_SOURCES } from '../../models/colorFormula';
import { DefaultGraphicSetting } from '../../models/defaultGraphic';
import { NumberSetting, isChoiceSetting, isColorSetting, isNumberSetting, isReadableStyle } from '../../models/graphicStyles';
import { num } from '../../utils';
import { injectColorSampler } from '../color-value/color-sample';
import { ColorValueComponent } from '../color-value/color-value.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { BevelCompositionComponent } from './bevel-composition.component';
import { EffectColorsComponent } from './effect-colors.component';
import { LightColorsComponent } from './light-colors.component';

/** What applies while a setting is off. */
export interface SettingInEffect {
  text: string;
  /** A list that can be put back to the game's own shading. */
  list?: boolean;
  /** The colour, or its formula; null: not known. */
  color?: unknown;
  /** Several, taken in turn. */
  colors?: readonly unknown[];
}

/** A number with its unit: "40 %", "225°", "1 cell". */
export function withUnit({ unit }: Pick<NumberSetting, 'unit'>, value: number): string {
  const word = unit === 'cells' || unit === 'turns';
  return `${value}${unit === '%' || word ? ' ' : ''}${word && value === 1 ? unit.slice(0, -1) : unit}`;
}

/** What is inherited, in words: a number, how many entries a list has, or only where it comes from. */
export function describeInherited(setting: DefaultGraphicSetting, value: unknown, source: string): SettingInEffect {
  if (Array.isArray(value)) {
    const name = setting.key === 'light_colors' ? 'light' : 'tint';
    return { text: value.length === 0 ? `The game's usual shading, from ${source}` : `${value.length} ${name}${value.length === 1 ? '' : 's'}, from ${source}`, list: value.length > 0 };
  }
  if (isColorSetting(setting)) {
    return { text: `From ${source}`, color: isReadableStyle(setting, value) ? value : null };
  }
  const known = isNumberSetting(setting) && typeof value === 'number';
  return { text: known ? `${withUnit(setting, value)}, from ${source}` : `From ${source}`, list: !isNumberSetting(setting) };
}

/**
 * One setting of a style or of the game's own graphic: a switch, then its control (a slider, a choice, a colour or a list), or what
 * applies while it is off. A value the editor cannot read is shown read-only.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BevelCompositionComponent, ColorValueComponent, EffectColorsComponent, LightColorsComponent, TemplatedBadgeComponent],
  selector: 'app-setting-row',
  host: { class: 'graphics-field style-setting', '[class.wide]': 'list() !== null', '[attr.data-setting]': 'setting().key' },
  styles: `
    :host { display: block; }
    .light-arrow { display: inline-block; width: 1.25em; text-align: center; }
    .color-in-effect { display: inline-block; width: 1.4rem; height: 1.4rem; border: 1px solid rgba(0, 0, 0, 0.25); border-radius: 0.35rem; vertical-align: middle; }`,
  template: `
    @if (kept()) {
      <div class="col-sm-3">{{setting().label}}</div>
      <app-templated-badge [value]="value()" clearable="always" (cleared)="valueChange.emit(null)"></app-templated-badge>
    } @else {
      <div class="col-sm-3">
        <div class="form-check form-switch">
          <input type="checkbox" class="form-check-input" id="{{key()}}_define" #defineInput [checked]="defined()" (change)="turned.emit(defineInput.checked)">
          <label class="form-check-label" for="{{key()}}_define">{{setting().label}}</label>
        </div>
      </div>
      @if (setting().about !== '') {
        <p class="small text-body-secondary mb-1">{{setting().about}}</p>
      }
      @if (!defined()) {
        <div>
          @if (inheritedHex(); as hex) {
            <span class="color-in-effect me-2" [style.background-color]="hex" aria-hidden="true"></span>
          }
          @for (hex of inheritedColors(); track $index) {
            <span class="color-in-effect me-1" [style.background-color]="hex" aria-hidden="true"></span>
          }
          <span class="d-inline-block style-inherited">{{inherited().text}}</span>
          @if (inherited().list) {
            <button type="button" class="btn btn-outline-secondary btn-sm ms-2" id="{{key()}}_usual" (click)="valueChange.emit([])">Use the game's usual shading</button>
          }
        </div>
      } @else if (number(); as number) {
        <div class="d-flex align-items-start gap-3">
          <span class="number-value text-nowrap">{{withUnit(number, number.value)}}</span>
          @if (number.key === 'degradation_direction') {
            <span class="fs-4 light-arrow" aria-hidden="true"><i class="fas fa-arrow-right" [style.transform]="'rotate(' + number.value + 'deg)'"></i></span>
          }
          <div class="flex-grow-1">
            <input type="range" class="form-range" id="{{key()}}" #range [min]="number.min" [max]="number.max" [step]="number.step ?? 1" [attr.aria-label]="group() + ': ' + number.label"
              [value]="number.value" (input)="valueChange.emit(+range.value)">
            @if (number.mark) {
              <div class="slider-marks position-relative small text-body-secondary text-center lh-1" style="height: 1.6rem" aria-hidden="true">
                <span class="slider-mark position-absolute translate-middle-x text-nowrap" [style.left]="markPosition(number)">|<br>Default</span>
              </div>
            }
          </div>
        </div>
      } @else if (choice(); as choice) {
        <div>
          <select class="form-select w-auto" id="{{key()}}" #option [attr.aria-label]="group() + ': ' + choice.label" (change)="valueChange.emit(option.value)">
            @for (one of choice.options; track one.key) {
              <option [value]="one.key" [selected]="one.key === value()">{{one.label}}</option>
            }
          </select>
        </div>
      } @else if (isColor()) {
        <app-color-value [value]="value()" [sources]="sources()" [variables]="variables()" [key]="key()" [label]="group() + ': ' + setting().label" [compact]="true"
          [cellNote]="setting().key === 'color' ? cellNote : ''" [revision]="revision()"
          (valueChange)="valueChange.emit($event)"></app-color-value>
      } @else if (list(); as list) {
        @if (setting().key === 'light_colors') {
          <app-light-colors [entries]="list" [key]="key()" [sources]="sources()" [variables]="variables()" [revision]="revision()" (entriesChange)="valueChange.emit($event)"></app-light-colors>
        } @else if (setting().key === 'colors') {
          <app-effect-colors [entries]="list" [key]="key()" [sources]="sources()" [variables]="variables()" [revision]="revision()" (entriesChange)="valueChange.emit($event)"></app-effect-colors>
        } @else {
          <app-bevel-composition [entries]="list" [key]="key()" [sources]="sources()" [variables]="variables()" [revision]="revision()" (entriesChange)="valueChange.emit($event)"></app-bevel-composition>
        }
      }
    }`
})
export class SettingRowComponent {
  readonly setting = input.required<DefaultGraphicSetting>();
  /** The saved value; undefined: not set. */
  readonly value = input.required<unknown>();
  readonly inherited = input.required<SettingInEffect>();
  /** What the setting is of, for the accessible names. */
  readonly group = input.required<string>();
  /** Id of its control, and prefix of the others. */
  readonly key = input.required<string>();
  /** The colours of the map its colours can start from. */
  readonly sources = input<readonly ColorSource[]>(PLACE_SOURCES.graphics);
  /** The variables of the samples of its colours; null: the engine's own examples. */
  readonly variables = input<Partial<VariablesMotor> | null>(null);
  /** A new one reloads the calculations (the host cancelled). */
  readonly revision = input<unknown>(null);
  /** Switched on or off: the host knows the value it starts with. */
  readonly turned = output<boolean>();
  /** A new value; null: not set. */
  readonly valueChange = output<unknown>();

  private readonly sampler = injectColorSampler();
  readonly withUnit = withUnit;
  readonly cellNote = "Each wall gets its own shade of the map's color: its color variation is already part of it.";
  readonly defined = computed(() => this.value() !== undefined);
  readonly kept = computed(() => this.defined() && !isReadableStyle(this.setting(), this.value()));
  readonly list = computed(() => {
    const value = this.value();
    return Array.isArray(value) && !this.kept() ? value as readonly unknown[] : null;
  });
  readonly number = computed(() => {
    const setting = this.setting();
    const value = num(this.value());
    return isNumberSetting(setting) && value !== null ? { ...setting, value } : null;
  });
  readonly choice = computed(() => { const setting = this.setting(); return isChoiceSetting(setting) && this.defined() && !this.kept() ? setting : null; });
  readonly isColor = computed(() => isColorSetting(this.setting()) && this.defined() && !this.kept());
  readonly inheritedHex = computed(() => { const { color } = this.inherited(); return color ? this.sampler(color, this.variables(), this.sources()) : null; });

  readonly inheritedColors = computed(() => (this.inherited().colors ?? []).map(color => this.sampler(color, this.variables(), this.sources())));

  /** Where the mark sits under a slider, allowing for the width of its 1rem thumb. */
  markPosition({ min, max, start }: NumberSetting): string {
    const share = (start - min) / (max - min);
    return `calc(${share * 100}% + ${0.5 - share}rem)`;
  }
}
