import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import {
  GraphicStyles, InheritedStyles, STYLE_GROUPS, StyleGroupKey, StyleKey, StyleNumberSetting, StyleSetting, inheritedStyle, isNumberSetting, startingStyle
} from '../../models/graphicStyles';
import { DefaultGraphicComponent } from '../graphic-slot/default-graphic.component';
import { GraphicValueComponent } from '../graphic-slot/graphic-value.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { BevelCompositionComponent } from './bevel-composition.component';
import { LightColorsComponent } from './light-colors.component';

/** What the samples of the spheres and the blocks draw. */
const SAMPLE_SPHERE = { animation: [{ sphere: { size: 90, color: { red: 150, green: 0, blue: 0 } } }] };
const SAMPLE_BLOCK = { animation: [{ beveled_block: { size: 96, color: '{{map_base_color}}' } }] };

/**
 * A section's styles: how the game shades its spheres, beveled blocks and default walls, each with a sample drawn by the
 * engine (1.9.0 or later) with the styles in effect, as being edited. Edits the styles in place.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BevelCompositionComponent, DefaultGraphicComponent, GraphicValueComponent, LightColorsComponent, TemplatedBadgeComponent],
  selector: 'app-graphic-styles',
  templateUrl: './graphic-styles.component.html',
  styles: `
    .style-settings { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, max(18rem, 40%)), 1fr)); gap: 0.75rem; }
    .style-settings > .wide { grid-column: 1 / -1; }
    .style-sample { flex: none; min-width: 72px; text-align: center; }
    .light-arrow { display: inline-block; width: 1.25em; text-align: center; }`
})
export class GraphicStylesComponent {
  readonly styles = input.required<GraphicStyles>();
  readonly key = input.required<string>();
  /** The sections that count where this one sets nothing, in the game's order. */
  readonly inherited = input<readonly InheritedStyles[]>([]);
  /** What an unset setting with nothing to inherit says. */
  readonly emptyText = input('The game decides');
  readonly changed = output<void>();

  readonly sampleSphere = SAMPLE_SPHERE;
  readonly sampleBlock = SAMPLE_BLOCK;
  /** Whether the engine draws styles; null until it is known. */
  readonly drawable = signal<boolean | null>(null);
  private readonly revision = signal(0);

  /** The styles as they are now (edited in place). */
  readonly parts = computed(() => {
    this.revision();
    const styles = this.styles();
    return STYLE_GROUPS.map(({ key: group, label, about, settings }) => ({
      group, label, about, kept: styles.keptGroup(group),
      rows: settings.map(setting => ({
        setting, id: `${this.key()}_${group}_${setting.key}`, kept: styles.kept(group, setting),
        // the field's place in the saved section
        path: `appearance.graphic_styles.${group}.${setting.key}`,
        number: isNumberSetting(setting) ? { ...setting, value: styles.number(group, setting.key) } : null,
        list: isNumberSetting(setting) ? null : styles.list(group, setting.key),
        inherited: this.inheritedText(group, setting)
      }))
    }));
  });
  readonly whole = computed(() => { this.revision(); return this.styles().whole; });

  constructor() {
    void inject(EngineLoaderService).supports('styles').then(drawable => this.drawable.set(drawable));
  }

  /** What applies while a setting is unset; `lists` true: a list that can be put back to the game's own shading. */
  private inheritedText(group: StyleGroupKey, setting: StyleSetting): { text: string; lists: boolean } {
    const found = inheritedStyle(this.styles(), this.inherited(), group, setting.key);
    if (found === null) {
      return { text: this.emptyText(), lists: false };
    }
    const { value, source } = found;
    if (Array.isArray(value)) {
      const name = setting.key === 'light_colors' ? 'light' : 'tint';
      return { text: value.length === 0 ? `The game's usual shading, from ${source}` : `${value.length} ${name}${value.length === 1 ? '' : 's'}, from ${source}`, lists: value.length > 0 };
    }
    const known = isNumberSetting(setting) && typeof value === 'number';
    return { text: known ? `${value}${this.unit(setting)}, from ${source}` : `From ${source}`, lists: !isNumberSetting(setting) };
  }

  unit({ unit }: Pick<StyleNumberSetting, 'unit'>): string {
    return unit === '%' ? ' %' : unit;
  }

  /** Where the mark sits under a slider, allowing for the width of its 1rem thumb. */
  markPosition({ min, max, start }: StyleNumberSetting): string {
    const share = (start - min) / (max - min);
    return `calc(${share * 100}% + ${0.5 - share}rem)`;
  }

  define(group: StyleGroupKey, setting: StyleSetting, defined: boolean): void {
    this.set(group, setting.key, defined ? startingStyle(this.styles(), this.inherited(), group, setting) : null);
  }

  set(group: StyleGroupKey, key: StyleKey, value: number | readonly unknown[] | null): void {
    this.styles().set(group, key, value);
    this.edited();
  }

  clearGroup(group: StyleGroupKey): void {
    this.styles().clearGroup(group);
    this.edited();
  }

  clearWhole(): void {
    this.styles().whole = undefined;
    this.edited();
  }

  private edited(): void {
    this.revision.update(n => n + 1);
    this.changed.emit();
  }
}
