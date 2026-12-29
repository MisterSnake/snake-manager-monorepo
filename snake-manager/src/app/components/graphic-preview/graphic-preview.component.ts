import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { EngineLoaderService, GraphicsTools } from '../../engine/engine-loader.service';
import { resolveGraphic } from '../../engine/graphic-resolution';
import type { ManejadorPreview, OpcionesPreview, ProblemaGrafica, TipoGrafica, VariablesMotor } from '../../engine/snake-engine';
import { injectGraphicStyles } from '../graphic-view/graphic-variables';
import { GraphicSituations, graphicSituations, readsVariables } from '../../models/graphicTemplate';

type Aspect = keyof GraphicSituations;

const ASPECTS: readonly { aspect: Aspect; label: string }[] = [
  { aspect: 'direction', label: 'Direction' }, { aspect: 'state', label: 'State' }, { aspect: 'action', label: 'Action' }
];
const VALUE_LABELS: Readonly<Record<string, string>> = {
  right: 'Right', down: 'Down', left: 'Left', up: 'Up',
  normal: 'Normal', poisoned: 'Poisoned', burned: 'Burned', frozen: 'Frozen', electrocuted: 'Electrocuted', dead: 'Dead',
  initial: 'Before starting', moving: 'Moving', eating: 'Eating', crashing_wall: 'Crashing into a wall',
  crashing_enemy: 'Crashing into an enemy', initialization: 'Appearing', nothing: 'Still'
};
/** The square of cells shown, with the graphic in the middle one, and a cell's size: an effect is much larger than its own. */
const BOARD = { cells: 3, cell: 72 };
const EFFECT_BOARD = { cells: 11, cell: 22 };
/** In a list: the graphic alone, without the grid. */
const COMPACT_BOARD = { cells: 1, cell: 40 };
const COMPACT_EFFECT_BOARD = { cells: 11, cell: 6 };

/**
 * A graphic template drawn and animated by the engine (1.8.0 or later), with its parameters' values, and selectors for
 * the situations it draws differently. Inside an adventure it has the styles in effect there. A soft grid of the board's cells behind it shows its size. It says when it cannot be shown, without the technical detail (`problems`).
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-graphic-preview',
  styles: `
    /* a line at the start of each cell, and the shadow for the last ones */
    .graphic-grid {
      background-image: linear-gradient(to right, #e4e7eb 1px, transparent 1px), linear-gradient(to bottom, #e4e7eb 1px, transparent 1px);
      box-shadow: inset -1px -1px 0 #e4e7eb;
    }`,
  template: `
    <canvas #canvas class="graphic-canvas" [class.graphic-grid]="!compact()" [style.background-size]="board().cell + 'px ' + board().cell + 'px'" role="img" [attr.aria-label]="label()" [hidden]="status() !== 'ready' || failed()"></canvas>
    @if (status() === 'unavailable') {
      <span class="small text-body-secondary graphic-unavailable" title="Graphics cannot be shown: they need game engine 1.8.0 or later.">{{compact() ? '—' : 'Graphics cannot be shown: they need game engine 1.8.0 or later.'}}</span>
    } @else if (failed()) {
      <span class="small text-body-secondary graphic-failed" title="This graphic cannot be shown.">{{compact() ? '—' : 'This graphic cannot be shown.'}}</span>
    } @else if (!compact()) {
      @if (selectors().length > 0) {
        <div class="d-flex gap-2 flex-wrap mt-2 graphic-situation">
          @for (selector of selectors(); track selector.aspect) {
            <div>
              <label class="form-label small mb-0" for="{{key()}}_{{selector.aspect}}">{{selector.label}}</label>
              <select class="form-select form-select-sm w-auto" id="{{key()}}_{{selector.aspect}}" #choice (change)="choose(selector.aspect, choice.value)">
                @for (value of selector.values; track value) {
                  <option [value]="value" [selected]="value === situation()[selector.aspect]">{{valueLabels[value]}}</option>
                }
              </select>
            </div>
          }
        </div>
      }
      @if (sampled()) {
        <p class="small text-body-secondary mt-2 mb-0 graphic-sampled">It changes with the map: it is shown here with sample values.</p>
      }
    }`
})
export class GraphicPreviewComponent {
  /** The template's type (`graphic_...`). */
  readonly kind = input.required<string>();
  readonly body = input.required<unknown>();
  /** Its inner templates, as saved. */
  readonly inner = input<readonly unknown[]>([]);
  /** The values of its parameters; those not given take their default. */
  readonly values = input<Readonly<Record<string, unknown>>>({});
  /** The values of the game's and the map's variables; null: the engine's samples. */
  readonly variables = input<Partial<VariablesMotor> | null>(null);
  /** Small and alone, for a list. */
  readonly compact = input(false);
  /** The side of a small one, in pixels (not for an effect). */
  readonly size = input(COMPACT_BOARD.cell);
  readonly label = input('Preview of the graphic');
  readonly key = input('graphic');
  /** What the engine says is wrong with it. */
  readonly problems = output<readonly ProblemaGrafica[]>();

  readonly valueLabels = VALUE_LABELS;
  readonly status = signal<'loading' | 'ready' | 'unavailable'>('loading');
  readonly failed = signal(false);
  readonly board = computed(() => this.kind() === 'graphic_effect'
    ? (this.compact() ? COMPACT_EFFECT_BOARD : EFFECT_BOARD) : (this.compact() ? { cells: 1, cell: this.size() } : BOARD));
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  // engine objects stay out of signals: its animation must not drive change detection
  private tools: GraphicsTools | null = null;
  private preview: ManejadorPreview | null = null;
  private destroyed = false;
  private readonly styles = injectGraphicStyles();

  /** The graphic with its templates and parameters applied; undefined when it cannot be resolved. */
  private readonly definition = computed((): unknown => {
    if (this.status() !== 'ready' || this.tools === null) {
      return undefined;
    }
    try {
      return resolveGraphic(this.body(), this.inner(), this.values(), this.tools.resolverConfiguracion);
    } catch {
      return undefined;
    }
  });
  private readonly situations = computed(() => graphicSituations(this.kind(), this.definition()));
  readonly selectors = computed(() => ASPECTS.map(({ aspect, label }) => ({ aspect, label, values: this.situations()[aspect] as readonly string[] }))
    .filter(selector => selector.values.length > 1));
  private readonly chosen = signal<Partial<Record<Aspect, string>>>({});
  /** The situation shown: what was chosen, while the graphic still draws it differently. */
  readonly situation = computed((): Record<Aspect, string> => {
    const chosen = this.chosen();
    const situations = this.situations();
    const value = (aspect: Aspect): string => (situations[aspect] as readonly string[]).find(option => option === chosen[aspect]) ?? situations[aspect][0];
    return { direction: value('direction'), state: value('state'), action: value('action') };
  });
  readonly sampled = computed(() => this.variables() === null && readsVariables(this.definition()));

  constructor() {
    void inject(EngineLoaderService).loadGraphicsTools().then(tools => {
      this.tools = tools;
      this.status.set(tools === null ? 'unavailable' : 'ready');
    });
    effect(() => {
      if (this.status() !== 'ready') {
        return;
      }
      const canvas = this.canvas().nativeElement;
      const definition = this.definition();
      const options = this.options();
      untracked(() => this.draw(canvas, definition, options));
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.clear();
    });
  }

  choose(aspect: Aspect, value: string): void {
    this.chosen.update(chosen => ({ ...chosen, [aspect]: value }));
  }

  private options(): OpcionesPreview {
    const tipo = this.kind().replace('graphic_', '') as TipoGrafica;
    const options: OpcionesPreview = {
      tipo, variables: this.variables() ?? {},
      celdas: this.board().cells, pxCelda: this.board().cell
    };
    const estilos = this.styles();
    if (estilos !== null) {
      options.estilos = estilos;
    }
    // only what can be chosen: the engine has its own situation for each type
    for (const { aspect } of this.selectors()) {
      const value = this.situation()[aspect];
      Object.assign(options, { [{ direction: 'direccion', state: 'estado', action: 'accion' }[aspect]]: value });
    }
    return options;
  }

  private draw(canvas: HTMLCanvasElement, definition: unknown, options: OpcionesPreview): void {
    if (this.destroyed || this.tools === null) {
      return;
    }
    if (definition === undefined) {
      this.clear();
      this.failed.set(true);
      return;
    }
    try {
      if (this.preview === null) {
        this.preview = this.tools.crearPreview(canvas, definition, options);
      } else {
        this.preview.actualizar(definition, options);
      }
      const problems = this.preview.problemas;
      this.failed.set(problems.some(problem => problem.gravedad === 'error'));
      this.problems.emit(problems);
    } catch {
      this.clear();
      this.failed.set(true);
    }
  }

  private clear(): void {
    this.preview?.destruir();
    this.preview = null;
  }
}
