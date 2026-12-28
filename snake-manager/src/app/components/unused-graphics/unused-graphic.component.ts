import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { ToastrService } from 'ngx-toastr';
import { GraphicGeneration, ReportedProblem } from '../../models/graphicGeneration';
import { kindLabel } from '../../models/templateLibrary';
import { GraphicGenerationService } from '../../services/graphic-generation.service';
import { apiMessage } from '../../services/public-template.service';
import { UnusedGraphicsService } from '../../services/unused-graphics.service';
import { injectVisible } from '../graphic-preview/visible';
import { GraphicThumbnailComponent } from '../my-templates/graphic-thumbnail.component';

/**
 * An unused graphic (or a snake's head and body, which are saved and discarded together), or the one in progress. The
 * engine checks it once its row is seen: one it cannot draw can only be tried again or discarded.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, GraphicThumbnailComponent],
  selector: 'app-unused-graphic',
  // seen only when it has a size
  styles: ':host { min-height: 44px; }',
  templateUrl: './unused-graphic.component.html'
})
export class UnusedGraphicComponent {
  readonly generation = input.required<GraphicGeneration>();
  /** Another graphic is being made. */
  readonly busy = input(false);

  private readonly unused = inject(UnusedGraphicsService);
  private readonly generator = inject(GraphicGenerationService);
  private readonly toastr = inject(ToastrService);
  private readonly visible = injectVisible();
  readonly kindLabel = kindLabel;

  readonly graphics = computed(() => this.generation().graphics ?? []);
  readonly title = computed(() => this.graphics().map(graphic => `"${graphic.name}"`).join(' and '));
  /** Another result in the same row, after a retry or without a graphic that was used, is checked again. */
  private readonly result = computed(() => `${this.generation().ready_at} ${this.generation().types.join()}`);
  /** What the engine finds wrong; null until checked. */
  readonly problems = linkedSignal<string, readonly ReportedProblem[] | null>({ source: this.result, computation: () => null });
  readonly refused = computed(() => (this.problems()?.length ?? 0) > 0);
  readonly working = signal(false);
  /** The names being written to save it; null: it is not being saved. */
  readonly names = linkedSignal<string, string[] | null>({ source: this.result, computation: () => null });
  readonly nameErrors = signal<readonly (string | null)[]>([]);
  readonly error = signal<string | null>(null);

  constructor() {
    effect(() => {
      const result = this.result();
      if (this.visible() && this.problems() === null && this.graphics().length > 0) {
        untracked(() => void this.generator.findProblems(this.generation()).then(problems => {
          if (result === this.result()) {
            this.problems.set(problems);
          }
        }));
      }
    });
  }

  startSaving(): void {
    this.nameErrors.set([]);
    this.error.set(null);
    this.names.set(this.graphics().map(graphic => graphic.name));
  }

  setName(index: number, name: string): void {
    this.names.update(names => names?.map((value, i) => i === index ? name : value) ?? null);
    this.nameErrors.set([]);
  }

  async save(): Promise<void> {
    const names = this.names()?.map(name => name.trim());
    if (names === undefined || this.working()) {
      return;
    }
    await this.work('It could not be saved. Please try again.', async () => {
      const errors = await this.unused.nameErrors(names);
      this.nameErrors.set(errors);
      if (errors.every(error => error === null)) {
        await this.unused.save(this.generation(), names);
        this.toastr.success(`${names.map(name => `"${name}"`).join(' and ')} ${names.length === 1 ? 'is' : 'are'} now in your templates.`);
      }
    });
  }

  async discard(): Promise<void> {
    if (!this.working() && confirm(`Discard ${this.title()}? It is deleted for good.`)) {
      await this.work('It could not be discarded. Please try again.', () => this.unused.discard(this.generation()._id));
    }
  }

  /** In the dialog, which shows how it goes. */
  retry(): void {
    void this.generator.retryListed({ ...this.generation(), problems: this.problems() ?? [] });
  }

  private async work(failure: string, action: () => Promise<void>): Promise<void> {
    this.error.set(null);
    this.working.set(true);
    try {
      await action();
    } catch (error) {
      this.error.set(apiMessage(error) ?? failure);
    } finally {
      this.working.set(false);
    }
  }
}
