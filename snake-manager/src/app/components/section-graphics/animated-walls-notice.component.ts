import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { resolveGraphic } from '../../engine/graphic-resolution';
import { DrawableGraphic, injectGraphicContents } from '../graphic-slot/graphic-content';
import { SectionContext } from '../section-parameters/section-context';

/** Above this many, the notice is shown. */
export const MANY_ANIMATED_WALLS = 100;

/** Tells, without blocking anything, that many walls of the drawn board have an animated graphic: each is drawn on every frame. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-animated-walls-notice',
  template: `
    @if (count() > limit) {
      <div class="alert alert-warning py-2 animated-walls" role="status">{{count()}} walls of this board have an animated graphic. Each one is drawn on every frame,
        which can slow the game down on some devices.</div>
    }`
})
export class AnimatedWallsNoticeComponent {
  readonly limit = MANY_ANIMATED_WALLS;
  readonly count = signal(0);
  private readonly section = inject(SectionContext, { optional: true });
  private readonly loader = inject(EngineLoaderService);
  private runs = 0;

  /** The graphics of the board's walls, with how many walls have each. */
  private readonly used = computed(() => {
    const board = this.section?.board() ?? null;
    const walls = this.section?.boardGraphics()?.walls ?? null;
    if (board === null || walls === null) {
      return [];
    }
    const graphicAt = walls.on(board.columns, board.rows);
    const counts = walls.graphics.map(() => 0);
    board.walls.forEach((row, i) => row.forEach((wall, j) => { if (wall) { counts[graphicAt(i, j)]++; } }));
    return walls.graphics.map((graphic, index) => ({ graphic, count: counts[index] })).filter(({ graphic, count }) => graphic !== undefined && count > 0);
  });
  private readonly many = computed(() => this.used().reduce((sum, { count }) => sum + count, 0) > MANY_ANIMATED_WALLS);
  private readonly content = injectGraphicContents(() => this.many() ? this.used().map(({ graphic }) => graphic) : [], () => 'graphic_wall');

  constructor() {
    effect(() => {
      const contents = this.content();
      const used = this.used();
      untracked(() => void this.countAnimated(used.map(({ count }, i) => ({ count, content: contents[i] ?? null }))));
    });
  }

  private async countAnimated(used: readonly { count: number; content: DrawableGraphic | null }[]): Promise<void> {
    const run = ++this.runs;
    const drawable = used.filter(({ content }) => content !== null);
    const tools = drawable.length === 0 ? null : await this.loader.loadGraphicsTools();
    if (run !== this.runs) {
      return;
    }
    const isAnimated = (content: DrawableGraphic | null): boolean => {
      try {
        return content !== null && tools !== null
          && tools.revisarGrafica(resolveGraphic(content.body, content.inner, content.values, tools.resolverConfiguracion), { tipo: 'wall' }).animada;
      } catch {
        return false;
      }
    };
    this.count.set(drawable.reduce((sum, { count, content }) => sum + (isAnimated(content) ? count : 0), 0));
  }
}
