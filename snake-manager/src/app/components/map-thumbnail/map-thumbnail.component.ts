import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { PreviewImagesService } from '../../services/preview-images.service';
import { injectVisible } from '../graphic-preview/visible';

/** Generic board pictures, one per pastel palette. */
const GENERIC = [
  'assets/placeholder-map1.webp',
  'assets/placeholder-map2.webp',
  'assets/placeholder-map3.webp',
  'assets/placeholder-map4.webp',
] as const;

/**
 * The picture of an adventure in a list: its preview image, asked for once the card is in view. Without one, while it
 * loads or if it cannot be loaded, one of a few generic boards.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-map-thumbnail',
  template: `
    <div class="thumb" [class.thumb--green]="variant() === 'green'" [class.thumb--purple]="variant() === 'purple'">
      @if (image(); as url) {
        <img [src]="url" alt="" width="800" height="500" decoding="async">
      } @else {
        <img class="generic" [src]="generic()" alt="" width="800" height="500" loading="lazy" decoding="async">
      }
    </div>
  `,
  styleUrls: ['./map-thumbnail.component.css'],
})
export class MapThumbnailComponent {
  /** The frame's tint. */
  readonly variant = input<'green' | 'purple'>('green');
  /** Any number; picks one of the generic pictures. */
  readonly pattern = input(0);
  readonly adventureId = input<string | null>(null);
  /** The version of the adventure's preview image, or null without one. */
  readonly previewVersion = input<string | null>(null);

  private readonly images = inject(PreviewImagesService);
  private readonly visible = injectVisible();
  private readonly loaded = signal<{ version: string; url: string } | null>(null);
  readonly image = computed(() => {
    const loaded = this.loaded();
    return loaded !== null && loaded.version === this.previewVersion() ? loaded.url : null;
  });

  readonly generic = computed(() => {
    const n = GENERIC.length;
    return GENERIC[((Math.trunc(this.pattern()) % n) + n) % n];
  });

  constructor() {
    effect(() => {
      const id = this.adventureId();
      const version = this.previewVersion();
      if (this.visible() && id !== null && version !== null && this.image() === null) {
        this.images.load(id, version).then(url => {
          // the card may show another adventure by now
          if (version === this.previewVersion()) {
            this.loaded.set({ version, url });
          }
        }, () => { /* the generic board stays */ });
      }
    });
  }
}
