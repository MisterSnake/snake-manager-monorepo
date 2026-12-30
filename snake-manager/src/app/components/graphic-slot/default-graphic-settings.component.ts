import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { PLACE_SOURCES } from '../../models/colorFormula';
import {
  DEFAULT_GRAPHIC_FIELDS, DefaultGraphicPlace, DefaultGraphicSetting, DefaultGraphicSettings, gameDefaults, settingStyle, startingSetting
} from '../../models/defaultGraphic';
import { USUAL_OUTLINE, isColorSetting, isReadableStyle } from '../../models/graphicStyles';
import { JsonObject, asRecord, isRecord, num } from '../../utils';
import { DEFAULT_BASE_COLOR } from '../base-color/base-color.component';
import { fromHex } from '../base-color/hex';
import { injectGraphicStyles, injectGraphicVariables } from '../graphic-view/graphic-variables';
import { SettingInEffect, SettingRowComponent, describeInherited } from '../graphic-styles/setting-row.component';

const MAP_COLOR = '{{map_base_color}}';

/**
 * The settings of the game's own graphic in one place. Each is off until the author turns it on, showing what applies: the
 * style in effect or what the game uses, which is also what it starts with. Edits the settings in place.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SettingRowComponent],
  selector: 'app-default-graphic-settings',
  styles: `
    :host { display: grid; flex: 1 1 18rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); gap: 0.75rem; align-items: start; }
    .wide { grid-column: 1 / -1; }`,
  template: `
    @for (row of rows(); track row.setting.key) {
      <app-setting-row [setting]="row.setting" [value]="row.value" [inherited]="row.inherited" [group]="label()" [key]="key() + '_' + row.setting.key" [sources]="sources()" [variables]="variables()?.values ?? null" [revision]="settings()"
        [attr.data-param-field]="paramField() === null ? null : paramField() + '.default_graphic.' + row.setting.key"
        (turned)="set(row.setting.key, $event ? start(row.setting) : null)" (valueChange)="set(row.setting.key, $event)"></app-setting-row>
    }`
})
export class DefaultGraphicSettingsComponent {
  readonly settings = input.required<DefaultGraphicSettings>();
  readonly place = input.required<DefaultGraphicPlace>();
  /** The name of the place, for the accessible names. */
  readonly label = input.required<string>();
  /** Prefix of the element ids. */
  readonly key = input.required<string>();
  /** Where the graphic is in a template's body; null: its settings cannot be parameters. */
  readonly paramField = input<string | null>(null);
  readonly changed = output<void>();

  private readonly revision = signal(0);
  private readonly styles = injectGraphicStyles();
  readonly variables = injectGraphicVariables();
  readonly sources = computed(() => this.place() === 'walls.zone' ? PLACE_SOURCES.walls : PLACE_SOURCES.graphics);
  private readonly schema = signal<unknown>(null);
  private readonly defaults = computed(() => gameDefaults(this.schema(), this.place()));

  readonly rows = computed(() => {
    this.revision();
    return DEFAULT_GRAPHIC_FIELDS[this.place()].map(setting => ({ setting, value: this.settings().get(setting.key), inherited: this.inEffect(setting) }));
  });

  constructor() {
    void inject(EngineLoaderService).loadConfigurationTools().then(tools => this.schema.set(tools?.validator.schema ?? null));
  }

  /** The colour the game uses; null while it is not known (no engine). */
  private gameColor(setting: DefaultGraphicSetting): JsonObject | null {
    const value = setting.key === 'border_color' ? USUAL_OUTLINE : this.defaults()[setting.key];
    const color: unknown = value === MAP_COLOR ? this.variables()?.values?.map_base_color : value;
    return isRecord(color) ? Object.fromEntries(['red', 'green', 'blue'].map(channel => [channel, Math.round(num(color[channel]) ?? 0)])) : null;
  }

  private inEffect(setting: DefaultGraphicSetting): SettingInEffect {
    const found = settingStyle(this.stylesNow(), this.place(), setting);
    if (isColorSetting(setting) && found === null) {
      const text = setting.key === 'border_color' ? 'Black' : this.place() === 'walls.zone' ? "The map's colour" : 'The game decides';
      return { text, color: this.gameColor(setting) };
    }
    return found === null ? { text: 'The game decides' } : describeInherited(setting, found.value, found.source);
  }

  private stylesNow(): JsonObject | null {
    const styles = this.styles();
    return styles === null ? null : asRecord(styles);
  }

  start(setting: DefaultGraphicSetting): unknown {
    const inEffect = settingStyle(this.stylesNow(), this.place(), setting)?.value;
    if (!isColorSetting(setting)) {
      return startingSetting(setting, inEffect);
    }
    return isReadableStyle(setting, inEffect) ? inEffect : this.gameColor(setting) ?? fromHex(DEFAULT_BASE_COLOR);
  }

  set(key: string, value: unknown): void {
    this.settings().set(key, value);
    this.revision.update(n => n + 1);
    this.changed.emit();
  }
}
