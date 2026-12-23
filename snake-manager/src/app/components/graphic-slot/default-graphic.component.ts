import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { EngineLoaderService, GraphicsTools } from '../../engine/engine-loader.service';
import type { LugarGrafica, ManejadorPreview, VariablesMotor } from '../../engine/snake-engine';
import { injectGraphicVariables } from '../graphic-view/graphic-variables';

/** The cells shown for each effect, which spreads around its own; the others fill one. */
const EFFECT_CELLS: Readonly<Partial<Record<LugarGrafica, number>>> = {
  'item.on_eat': 11, 'walls.on_player_crash': 5, 'normal_enemy.on_player_crash': 5, 'erratic_enemy.on_player_crash': 5
};

/** The side of an effect, about the one of a chosen effect in a row. */
const EFFECT_SIZE = 66;

/**
 * What the game draws in a place where no graphic is chosen, animated by the engine (1.8.0 or later) with the colours of
 * the map being edited; nothing without it.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-default-graphic',
  template: `<canvas #canvas class="default-graphic" role="img" aria-label="The game's default graphic" [hidden]="!drawn()"></canvas>`
})
export class DefaultGraphicComponent {
  readonly place = input.required<LugarGrafica>();
  /** The side, in pixels; an effect has its own, larger, to be seen. */
  readonly size = input(40);
  readonly drawn = signal(false);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly variables = injectGraphicVariables();
  private readonly tools = signal<{ readonly engine: GraphicsTools } | null>(null);
  // the engine's object stays out of signals
  private preview: Pick<ManejadorPreview, 'destruir'> | null = null;
  private destroyed = false;

  constructor() {
    void inject(EngineLoaderService).loadGraphicsTools().then(engine => this.tools.set(engine && { engine }));
    effect(() => {
      const tools = this.tools();
      const variables = this.variables();
      const canvas = this.canvas().nativeElement;
      const [place, size] = [this.place(), this.size()];
      if (tools !== null && variables !== null) {
        untracked(() => this.draw(tools.engine, canvas, place, size, variables.values ?? {}));
      }
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.preview?.destruir();
    });
  }

  private draw(engine: GraphicsTools, canvas: HTMLCanvasElement, place: LugarGrafica, size: number, variables: Partial<VariablesMotor>): void {
    if (this.destroyed) {
      return;
    }
    this.preview?.destruir();
    this.preview = null;
    const celdas = EFFECT_CELLS[place] ?? 1;
    const side = place in EFFECT_CELLS ? EFFECT_SIZE : size;
    try {
      this.preview = engine.crearPreviewPorDefecto(canvas, place, { variables, celdas, pxCelda: Math.round(side / celdas) });
    } catch {
      // the text beside it already says that the game's default applies
    }
    this.drawn.set(this.preview !== null);
  }
}
