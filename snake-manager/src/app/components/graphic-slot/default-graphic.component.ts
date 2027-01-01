import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { EngineLoaderService, GraphicsTools } from '../../engine/engine-loader.service';
import type { EstilosGraficos, LugarGrafica, ManejadorPreview, ParametrosGraficaPorDefecto, VariablesMotor } from '../../engine/snake-engine';
import { drawableSettings } from '../../models/defaultGraphic';
import { JsonObject } from '../../utils';
import { injectGraphicStyles, injectGraphicVariables } from '../graphic-view/graphic-variables';

/** The cells shown for each effect, which spreads around its own; the others fill one. */
const EFFECT_CELLS: Readonly<Partial<Record<LugarGrafica, number>>> = {
  'item.on_eat': 11, 'walls.on_player_crash': 5, 'normal_enemy.on_player_crash': 5, 'erratic_enemy.on_player_crash': 5
};

/** The side of an effect: small, about the one of a chosen effect in a row, and large. */
const EFFECT_SIZE = 66;
const LARGE_EFFECT_SIZE = 240;

/**
 * What the game draws in a place where no graphic is chosen, or with the settings chosen for it, animated by the engine (1.8.0 or later) with the colours of
 * the map being edited and the styles in effect; nothing without it.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-default-graphic',
  styles: `
    .effect { display: flex; align-items: center; justify-content: center; }
    .effect > canvas { max-width: 100%; max-height: 100%; }`,
  // the box of an effect keeps its size however far its settings make it spread: the canvas is reduced to fit
  template: `
    <span [class.effect]="box() !== null" [style.width.px]="box()" [style.height.px]="box()">
      <canvas #canvas class="default-graphic" role="img" [attr.aria-label]="label()" [hidden]="!drawn()"></canvas>
    </span>`
})
export class DefaultGraphicComponent {
  readonly place = input.required<LugarGrafica>();
  /** The settings of the game's own graphic (the content of `default_graphic`). */
  readonly settings = input<JsonObject | null>(null);
  /** The side, in pixels; an effect has its own, larger, to be seen. */
  readonly size = input(40);
  readonly label = input("The game's default graphic");
  readonly drawn = signal(false);
  private readonly effectSide = computed(() => this.place() in EFFECT_CELLS ? this.size() > EFFECT_SIZE ? LARGE_EFFECT_SIZE : EFFECT_SIZE : null);
  readonly box = computed(() => this.drawn() ? this.effectSide() : null);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly variables = injectGraphicVariables();
  private readonly styles = injectGraphicStyles();
  /** Drawn again only when they change, not on every edit of the section. */
  private readonly parameters = computed(() => drawableSettings(this.settings()), { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) });
  private readonly tools = signal<{ readonly engine: GraphicsTools } | null>(null);
  // the engine's object stays out of signals
  private preview: Pick<ManejadorPreview, 'destruir'> | null = null;
  private destroyed = false;
  private frame = 0;

  constructor() {
    void inject(EngineLoaderService).loadGraphicsTools().then(engine => this.tools.set(engine && { engine }));
    effect(() => {
      const tools = this.tools();
      const variables = this.variables();
      const styles = this.styles();
      const parameters = this.parameters();
      const canvas = this.canvas().nativeElement;
      const [place, side] = [this.place(), this.effectSide() ?? this.size()];
      if (tools !== null && variables !== null) {
        const draw = () => this.draw(tools.engine, canvas, place, side, variables.values ?? {}, styles, parameters);
        cancelAnimationFrame(this.frame);
        // an effect takes longer to prepare: while a slider moves, only its last value of each frame is drawn
        if (place in EFFECT_CELLS && this.preview !== null) {
          this.frame = requestAnimationFrame(draw);
        } else {
          untracked(draw);
        }
      }
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      cancelAnimationFrame(this.frame);
      this.preview?.destruir();
    });
  }

  private draw(engine: GraphicsTools, canvas: HTMLCanvasElement, place: LugarGrafica, side: number, variables: Partial<VariablesMotor>,
    estilos: EstilosGraficos | null, parametros: ParametrosGraficaPorDefecto | null): void {
    if (this.destroyed) {
      return;
    }
    this.preview?.destruir();
    this.preview = null;
    const celdas = EFFECT_CELLS[place] ?? 1;
    try {
      // the map's colour as it is, as on the board: with its variation, each redraw would have another
      this.preview = engine.crearPreviewPorDefecto(canvas, place, { variables: { ...variables, map_color_variation: 0 }, ...(estilos !== null && { estilos }), ...(parametros !== null && { parametros }),
        // with settings, the engine shows the cells that they need
        ...((parametros === null || !(place in EFFECT_CELLS)) && { celdas }), pxCelda: Math.round(side / celdas) });
    } catch {
      // the text beside it already says that the game's default applies
    }
    this.drawn.set(this.preview !== null);
  }
}
