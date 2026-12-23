import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { EntityGraphics } from '../../models/sectionGraphics';
import { asRecord, hasKeys } from '../../utils';
import { injectVisible } from '../graphic-preview/visible';
import { DefaultGraphicComponent } from '../graphic-slot/default-graphic.component';
import { GraphicValueComponent } from '../graphic-slot/graphic-value.component';
import { SectionContext } from '../section-parameters/section-context';

/** The side of the preview, in pixels: it does not make a row taller. */
const SIZE = 26;

/**
 * How an item looks in the game, small, for its row in the fruit list: its own graphic, else the one of its templates,
 * the section's default for items or the game's. Drawn only while the row can be seen.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DefaultGraphicComponent, GraphicValueComponent],
  selector: 'app-item-preview',
  styles: ':host { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; flex: none; }',
  template: `
    @if (visible()) {
      @if (value(); as graphic) {
        <app-graphic-value class="d-inline-flex" kind="graphic_item" [value]="graphic" [size]="size" label="The item's graphic"></app-graphic-value>
      } @else {
        <app-default-graphic place="item.entity" class="d-inline-flex" [size]="size"></app-default-graphic>
      }
    }`
})
export class ItemPreviewComponent {
  /** The item's own `graphic` as saved, in JSON: the item is edited in place, which this could not see. */
  readonly own = input('{}');
  /** The `graphic` its templates give it, as the engine resolves them. */
  readonly fromTemplates = input<unknown>(undefined);

  readonly size = SIZE;
  readonly visible = injectVisible();
  private readonly section = inject(SectionContext, { optional: true });

  readonly value = computed((): unknown => {
    const own = asRecord(JSON.parse(this.own()));
    // any graphic of its own replaces the one of its templates as a whole
    const graphic = EntityGraphics.ofItem(hasKeys(own) ? own['graphic'] : this.fromTemplates()).slot('entity').getSnakeParams();
    const applying = this.section?.itemGraphics() ?? null;
    return graphic === undefined ? applying?.inherited('entity')?.value ?? null : applying?.named(graphic) ?? graphic;
  });
}
