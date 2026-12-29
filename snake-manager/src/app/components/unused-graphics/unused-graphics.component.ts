import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { GraphicGeneration } from '../../models/graphicGeneration';
import { GraphicGenerationService } from '../../services/graphic-generation.service';
import { LibraryNewsService } from '../../services/library-news.service';
import { UnusedGraphicsService } from '../../services/unused-graphics.service';
import { UnusedGraphicComponent } from './unused-graphic.component';
import { MenuArtComponent } from '../menu-art/menu-art.component';

/** The generated graphics that were not saved, used or discarded, with the one in progress; the newest first. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MenuArtComponent, UnusedGraphicComponent],
  selector: 'app-unused-graphics',
  templateUrl: './unused-graphics.component.html'
})
export class UnusedGraphicsComponent {
  private readonly unused = inject(UnusedGraphicsService);
  private readonly news = inject(LibraryNewsService);
  private readonly generator = inject(GraphicGenerationService);

  /** Null until loaded. */
  readonly items = signal<readonly GraphicGeneration[] | null>(null);
  readonly failed = signal(false);
  readonly loading = signal(false);
  /** How many pages are shown. */
  private pages = 1;
  readonly more = signal(false);
  private runs = 0;

  /** True while a graphic is being made: another one cannot be tried again meanwhile. */
  readonly busy = computed(() => (this.items() ?? []).some(item => item.status === 'running'));
  /** Null until known. */
  readonly canGenerate = computed(() => this.generator.quota()?.available ?? null);

  constructor() {
    void this.generator.loadQuota();
    effect(() => {
      this.unused.changes();
      untracked(() => void this.load());
    });
  }

  private async load(): Promise<void> {
    const run = ++this.runs;
    this.loading.set(true);
    try {
      const items = new Map<string, GraphicGeneration>();
      let more = true;
      for (let page = 1; page <= this.pages && more; page++) {
        const loaded = await this.unused.list(page);
        // one that arrived between two pages moves the others: the same one can be in both
        loaded.items.forEach(item => items.set(item._id, item));
        more = page < loaded.totalPages;
      }
      if (run !== this.runs) {
        return;
      }
      this.items.set([...items.values()]);
      this.more.set(more);
      this.failed.set(false);
      void this.news.read('unused_graphics', [...items.values()].map(item => item.ready_at));
      if (this.busy()) {
        // started in another window: the list changes when it ends
        void this.generator.resume();
      }
    } catch {
      if (run === this.runs) {
        this.failed.set(true);
      }
    } finally {
      if (run === this.runs) {
        this.loading.set(false);
      }
    }
  }

  showMore(): void {
    this.pages++;
    void this.load();
  }

  generate(): void {
    this.generator.open({});
  }
}
