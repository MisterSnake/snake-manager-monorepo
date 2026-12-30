import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import {
  GraphicStyles, InheritedStyles, STYLE_GROUPS, StyleGroupKey, StyleKey, StyleSetting, inheritedStyle, isColorSetting, isReadableStyle, startingStyle
} from '../../models/graphicStyles';
import { JsonObject, asRecord, isRecord, num } from '../../utils';
import { DEFAULT_BASE_COLOR } from '../base-color/base-color.component';
import { fromHex, toHex } from '../base-color/hex';
import { injectGraphicVariables } from '../graphic-view/graphic-variables';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { SettingInEffect, SettingRowComponent, describeInherited } from './setting-row.component';

/** The settings of one kind of style, as entries of the grid around it. Edits the styles in place. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SettingRowComponent, TemplatedBadgeComponent],
  selector: 'app-style-settings',
  styles: `
    :host { display: contents; }
    .wide { grid-column: 1 / -1; }`,
  template: `
    @if (kept() !== undefined) {
      <app-templated-badge [value]="kept()" clearable="always" (cleared)="clear()"></app-templated-badge>
    } @else {
      @for (row of rows(); track row.setting.key) {
        <app-setting-row [setting]="row.setting" [value]="row.value" [inherited]="row.inherited" [group]="part().label" [key]="row.id" [attr.data-param-field]="row.path"
          (turned)="define(row.setting, $event)" (valueChange)="set(row.setting.key, $event)"></app-setting-row>
      }
    }`
})
export class StyleSettingsComponent {
  readonly styles = input.required<GraphicStyles>();
  readonly group = input.required<StyleGroupKey>();
  /** Prefix of the element ids. */
  readonly key = input.required<string>();
  /** The sections that count where this one sets nothing, in the game's order. A new list reads the styles again. */
  readonly inherited = input<readonly InheritedStyles[]>([]);
  /** What an unset setting with nothing to inherit says. */
  readonly emptyText = input('The game decides');
  readonly changed = output<void>();

  private readonly revision = signal(0);
  private readonly variables = injectGraphicVariables();
  /** The map's colour, which the walls have without one of their own; null while it is not known (no engine). */
  private readonly mapColor = computed((): JsonObject | null => {
    const color: unknown = this.variables()?.values?.map_base_color;
    return isRecord(color) ? Object.fromEntries(['red', 'green', 'blue'].map(channel => [channel, Math.round(num(asRecord(color)[channel]) ?? 0)])) : null;
  });
  readonly part = computed(() => STYLE_GROUPS.find(({ key }) => key === this.group())!);
  /** The styles as they are now (edited in place, here or in another group). */
  private readonly current = computed(() => {
    this.revision();
    return { styles: this.styles(), inherited: this.inherited() };
  });
  /** What the editor cannot read, of all the styles or of these. */
  readonly kept = computed(() => {
    const { styles } = this.current();
    return styles.whole ?? styles.keptGroup(this.group());
  });
  readonly rows = computed(() => {
    const { styles } = this.current();
    const group = this.group();
    return this.part().settings.map(setting => ({
      setting, id: `${this.key()}_${group}_${setting.key}`, value: styles.value(group, setting.key),
      // the field's place in the saved section
      path: `appearance.graphic_styles.${group}.${setting.key}`,
      inherited: this.inheritedText(setting)
    }));
  });

  /** What applies while a setting is unset. */
  private inheritedText(setting: StyleSetting): SettingInEffect {
    const { styles, inherited } = this.current();
    const found = inheritedStyle(styles, inherited, this.group(), setting.key);
    if (found === null && isColorSetting(setting) && this.emptyText() === 'The game decides') {
      const color = this.mapColor();
      return { text: "The map's colour", hex: color && toHex(color) };
    }
    return found === null ? { text: this.emptyText() } : describeInherited(setting, found.value, found.source);
  }

  define(setting: StyleSetting, defined: boolean): void {
    this.set(setting.key, defined ? this.start(setting) : null);
  }

  private start(setting: StyleSetting): unknown {
    if (!isColorSetting(setting)) {
      return startingStyle(this.styles(), this.inherited(), this.group(), setting);
    }
    const inherited = inheritedStyle(this.styles(), this.inherited(), this.group(), setting.key)?.value;
    return isReadableStyle(setting, inherited) ? inherited : this.mapColor() ?? fromHex(DEFAULT_BASE_COLOR);
  }

  set(key: StyleKey, value: unknown): void {
    this.styles().set(this.group(), key, value);
    this.edited();
  }

  clear(): void {
    const styles = this.styles();
    if (styles.whole !== undefined) {
      styles.whole = undefined;
    } else {
      styles.clearGroup(this.group());
    }
    this.edited();
  }

  private edited(): void {
    this.revision.update(n => n + 1);
    this.changed.emit();
  }
}
