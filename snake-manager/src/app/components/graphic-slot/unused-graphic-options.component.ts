import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { GeneratedGraphic, freeGraphicName } from '../../models/graphicGeneration';
import { GraphicKind, GraphicOrigin } from '../../models/templateLibrary';
import { GraphicGenerationService } from '../../services/graphic-generation.service';
import { UnusedGraphicsService } from '../../services/unused-graphics.service';
import { GraphicThumbnailComponent } from '../my-templates/graphic-thumbnail.component';
import { SectionGraphicLibrary } from '../section-parameters/section-context';

interface UnusedOption {
  origin: GraphicOrigin;
  graphic: GeneratedGraphic;
}

/**
 * The unused graphics of one type, where a graphic is chosen: choosing one copies it as a template of the section and
 * gives its name. Those the section already has a copy of, and those the engine refuses, are left out.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GraphicThumbnailComponent],
  selector: 'app-unused-graphic-options',
  template: `
    @if (options().length > 0 || more()) {
      <div class="border rounded p-2 mt-1 unused-options">
        <h6 class="small mb-0">Unused graphics</h6>
        <p class="small text-body-secondary mb-1">Choosing one copies it to the templates of this section.</p>
        <div class="d-flex flex-wrap gap-2">
          @for (option of options(); track option.origin.generation) {
            <button type="button" class="btn btn-sm btn-outline-secondary unused-option" [attr.data-generation]="option.origin.generation" (click)="choose(option)">
              <app-graphic-thumbnail [graphic]="option.graphic"></app-graphic-thumbnail>
              <span class="d-block">{{option.graphic.name}}</span>
            </button>
          }
          @if (more()) {
            <button type="button" class="btn btn-sm btn-link unused-more" [disabled]="loading()" (click)="showMore()">Show more</button>
          }
        </div>
      </div>
    }
    @if (failed()) {
      <p class="small text-body-secondary mt-1 mb-0 unused-failed">Your unused graphics could not be loaded.</p>
    }`
})
export class UnusedGraphicOptionsComponent {
  readonly kind = input.required<GraphicKind>();
  readonly library = input.required<SectionGraphicLibrary>();
  /** The name of the template just added to the section. */
  readonly chosen = output<string>();

  private readonly unused = inject(UnusedGraphicsService);
  private readonly generator = inject(GraphicGenerationService);

  private readonly found = signal<readonly UnusedOption[]>([]);
  readonly options = computed(() => this.found().filter(({ origin }) => !this.library().holds(origin)));
  readonly more = signal(false);
  readonly loading = signal(false);
  readonly failed = signal(false);
  private pages = 1;
  private runs = 0;

  constructor() {
    effect(() => {
      this.kind();
      this.unused.changes();
      untracked(() => void this.load());
    });
  }

  showMore(): void {
    this.pages++;
    void this.load();
  }

  private async load(): Promise<void> {
    const run = ++this.runs;
    const type = this.kind();
    this.loading.set(true);
    try {
      const found = new Map<string, UnusedOption>();
      let more = true;
      for (let page = 1; page <= this.pages && more; page++) {
        const loaded = await this.unused.list(page, type);
        for (const { _id, animated, graphics } of loaded.items) {
          const graphic = graphics?.find(candidate => candidate.template_type === type);
          if (graphic !== undefined && (await this.generator.findProblems({ graphics: [graphic], animated })).length === 0) {
            found.set(_id, { origin: { generation: _id, type }, graphic });
          }
        }
        more = page < loaded.totalPages;
      }
      if (run === this.runs) {
        this.found.set([...found.values()]);
        this.more.set(more);
        this.failed.set(false);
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

  choose({ graphic, origin }: UnusedOption): void {
    const library = this.library();
    const name = freeGraphicName(graphic.name, candidate => library.taken(candidate));
    library.addGraphics([{ ...graphic, name }], origin.generation);
    this.chosen.emit(name);
  }
}
