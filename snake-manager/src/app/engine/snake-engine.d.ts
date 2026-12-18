// Public contract of the game engine (/play/engine/snake-engine.js), copied from the game's release.
// Do not edit by hand: when the major VERSION_API changes, copy the new file and update
// ENGINE_API_MAJOR in engine-loader.service.ts.

export declare const VERSION_API: string;

export interface ResultadoJuego {
  /** True when the adventure was completed; false when the lives ran out. */
  victoria: boolean;
  puntaje: number;
  /** Level reached (1 = first map). */
  nivel: number;
}

export interface OpcionesJuego {
  /** Starting map (1 = first); it also sets that level's difficulty. */
  mapa?: number;
  /**
   * Plays only the level given by `mapa` (or 1): clearing it wins, losing every life loses. The game does not
   * restart, and `alTerminar` is called once the player dismisses the final message (not when it appears).
   */
  singleMap?: boolean;
  /**
   * Values the global variables (`global_condition_name`) start with instead of 0/false, also after a restart.
   * Unused names are ignored; a value of the wrong type is ignored with a console warning.
   */
  globalVariables?: Record<string, number | boolean>;
  alTerminar?: (resultado: ResultadoJuego) => void;
}

export interface ManejadorJuego {
  /** Pauses a running game (resumed with Enter or a tap). No effect if it is already waiting for the player. */
  pausar(): void;
  /** Stops the game, removes its listeners and empties the element. */
  destruir(): void;
}

/** Mounts a game in the element (which must be in the document). Random adventure without a configuration. Destroys the previous one. */
export declare function montarJuego(elemento: HTMLElement, configuracion?: unknown, opciones?: OpcionesJuego): ManejadorJuego;

export interface OpcionesPreview {
  pxCelda?: number;
  calidad?: number;
  dprMaximo?: number;
  autoReproducir?: boolean;
}

export interface ManejadorPreview {
  reproducir(): void;
  pausar(): void;
  actualizar(definicionGrafica: unknown): void;
  destruir(): void;
}

/** Not implemented yet: throws Error('crearPreview no implementado'). */
export declare function crearPreview(canvas: HTMLCanvasElement, definicionGrafica: unknown, opciones?: OpcionesPreview): ManejadorPreview;
