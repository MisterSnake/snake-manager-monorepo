import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Placeholder board pictures, one per pastel palette. */
const PLACEHOLDERS = [
  'assets/placeholder-map1.webp',
  'assets/placeholder-map2.webp',
  'assets/placeholder-map3.webp',
  'assets/placeholder-map4.webp',
] as const;

/**
 * Thumbnail for an adventure card. A stand-in: the published list carries no `configuration`,
 * so it shows one of a few placeholder pictures, not the real map. When the engine's
 * `crearPreview` exists this component draws the real map instead, without changes to the list.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-map-thumbnail',
  template: `
    <div class="thumb" [class.thumb--green]="variant() === 'green'" [class.thumb--purple]="variant() === 'purple'">
      <img [src]="src()" alt="" width="800" height="500" loading="lazy" decoding="async">
    </div>
  `,
  styleUrls: ['./map-thumbnail.component.css'],
})
export class MapThumbnailComponent {
  /** The frame's tint. */
  readonly variant = input<'green' | 'purple'>('green');
  /** Any number; picks one of the placeholder pictures. */
  readonly pattern = input(0);

  readonly src = computed(() => {
    const n = PLACEHOLDERS.length;
    return PLACEHOLDERS[((Math.trunc(this.pattern()) % n) + n) % n];
  });
}
