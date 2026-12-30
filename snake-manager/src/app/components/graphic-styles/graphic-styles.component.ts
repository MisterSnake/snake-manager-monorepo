import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { GraphicStyles, InheritedStyles, SHARED_STYLE_GROUPS } from '../../models/graphicStyles';
import { GraphicValueComponent } from '../graphic-slot/graphic-value.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { StyleSettingsComponent } from './style-settings.component';

/** What the samples of the spheres and the blocks draw. */
const SAMPLE_SPHERE = { animation: [{ sphere: { size: 90, color: { red: 150, green: 0, blue: 0 } } }] };
const SAMPLE_BLOCK = { animation: [{ beveled_block: { size: 96, color: '{{map_base_color}}' } }] };

/**
 * A section's styles: how the game shades its spheres and beveled blocks, each with a sample drawn by the engine (1.9.0
 * or later) with the styles in effect, as being edited. The walls' own settings are in the group "Walls". Edits
 * the styles in place.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GraphicValueComponent, StyleSettingsComponent, TemplatedBadgeComponent],
  selector: 'app-graphic-styles',
  templateUrl: './graphic-styles.component.html',
  styles: `
    .style-settings { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, max(18rem, 40%)), 1fr)); gap: 0.75rem; }
    .style-sample { flex: none; min-width: 72px; text-align: center; }`
})
export class GraphicStylesComponent {
  readonly styles = input.required<GraphicStyles>();
  readonly key = input.required<string>();
  /** The sections that count where this one sets nothing, in the game's order. A new list reads the styles again. */
  readonly inherited = input<readonly InheritedStyles[]>([]);
  /** What an unset setting with nothing to inherit says. */
  readonly emptyText = input('The game decides');
  readonly changed = output<void>();

  readonly groups = SHARED_STYLE_GROUPS;
  readonly sampleSphere = SAMPLE_SPHERE;
  readonly sampleBlock = SAMPLE_BLOCK;
  /** Whether the engine draws styles; null until it is known. */
  readonly drawable = signal<boolean | null>(null);
  private readonly revision = signal(0);
  readonly whole = computed(() => { this.revision(); this.inherited(); return this.styles().whole; });

  constructor() {
    void inject(EngineLoaderService).supports('styles').then(drawable => this.drawable.set(drawable));
  }

  clearWhole(): void {
    this.styles().whole = undefined;
    this.revision.update(n => n + 1);
    this.changed.emit();
  }
}
