import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { PreviewImagesService } from '../../services/preview-images.service';

/**
 * All the preview images of an adventure, one at a time at its size (800 x 500), the cover first. Create it when the
 * user opens the adventure: it asks at once for the ones that are not kept yet.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-adventure-images',
  host: { '(keydown.arrowLeft)': 'move(-1)', '(keydown.arrowRight)': 'move(1)' },
  templateUrl: './adventure-images.component.html',
  styleUrls: ['./adventure-images.component.css'],
})
export class AdventureImagesComponent {
  private readonly images = inject(PreviewImagesService);

  readonly adventureId = input.required<string>();
  readonly name = input.required<string>();
  /** Their versions, the cover first. */
  readonly versions = input.required<readonly string[]>();

  readonly index = linkedSignal<readonly string[], number>({ source: this.versions, computation: () => 0 });
  /** The address of each one, once read; null for one that cannot be. */
  private readonly loaded = signal<ReadonlyMap<string, string | null>>(new Map());
  readonly list = computed(() => this.versions().map(version => ({ version, url: this.loaded().get(version) })));
  readonly shown = computed(() => this.list().at(this.index()));

  constructor() {
    effect(() => {
      const id = this.adventureId();
      for (const version of this.versions()) {
        this.images.load(id, version).catch(() => null)
          .then(url => this.loaded.update(loaded => new Map(loaded).set(version, url)));
      }
    });
  }

  /** To the next or the previous one, around the ends. */
  move(step: number): void {
    const count = this.versions().length;
    this.index.update(index => (index + step + count) % count);
  }
}
