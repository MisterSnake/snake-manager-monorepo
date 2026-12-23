// Public contract of the game engine (/play/engine/snake-engine.js), copied from the game's release.
// Do not edit by hand: when the major VERSION_API changes, copy the new file and update
// ENGINE_API_MAJOR in engine-loader.service.ts. Matches engine API 1.7.0; snake-engine.schema.json is copied from the
// same release.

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
  /**
   * Called for each warning about a numeric value while the configuration is read (API 1.6.0), once per field and
   * map. The warning is also logged in the console; an error thrown here is logged and the game goes on loading.
   */
  alAviso?: (aviso: AvisoValor) => void;
  /**
   * The device the configuration is read for (API 1.7.0): the device sections applied to each map and globally, the
   * ones templates and generation settings use, and `{{game_is_mobile}}`, also after a restart. The controls, layout
   * and hardware settings follow the real device: on-screen direction buttons and the room kept for them, the board's
   * position, mobile sound and graphics settings, and the full screen prompt. The keyboard steers on every device.
   * Without it the detected device is used; so it is, with a console warning, for any other value.
   */
  dispositivo?: Dispositivo;
}

/** Why a numeric value was not used as written. */
export type MotivoAviso =
  /** Outside the field's range: `valorUsado` is the nearest limit. */
  | 'fuera_de_rango'
  /** Not a finite number (a text, a malformed calculation, a divisor of 0...): the field is treated as not written. */
  | 'no_finito'
  /** A variable that is unknown, or not known yet when the field is read: the field is treated as not written. */
  | 'no_disponible'
  /** A condition of `if` that cannot be decided when the field is read: the field is treated as not written. */
  | 'condicion_no_admitida';

export interface AvisoValor {
  /** The field's path, such as `custom_maps[1].general.game_speed`. */
  campo: string;
  /** The level being prepared (1 = first map), or null for the game settings. */
  mapa: number | null;
  motivo: MotivoAviso;
  /** The value as written, or the number calculated for an out-of-range value. */
  valorOriginal: unknown;
  /** The number used, or null when the field is treated as not written. */
  valorUsado: number | null;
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

/** A device with its own configuration sections. */
export type Dispositivo = 'desktop' | 'mobile';

export interface OpcionesResolucion {
  /** Map to resolve (1 = first). Default 1. */
  mapa?: number;
  /** Default 'desktop'. */
  dispositivo?: Dispositivo;
  /** Shuffle `t_random_order` lists as a game does. Default false: the written order is kept. */
  ordenAleatorio?: boolean;
}

/** The sections of one level that the device reads, with templates applied. A section that is not an object is left out. */
export interface SeccionesResueltas {
  general?: Record<string, unknown>;
  desktop?: Record<string, unknown>;
  mobile?: Record<string, unknown>;
}

export interface ConfiguracionResuelta {
  general_configurations: SeccionesResueltas;
  /** Null when the adventure has no such map; an entry that is not an object gives no sections. */
  custom_map: SeccionesResueltas | null;
}

/**
 * Resolves templates (`template`, `base_template`, parameters, overrides, `t_repeat`, `t_complement`,
 * `t_random_order`) as a game starting map `mapa` on that device does, without a game: it touches neither the engine's
 * state nor the document, and does not modify its input. The result has no `define_templates` and validates against
 * `snake-engine.schema.json` (published next to this file; its `x-engine-api` keyword holds the API version).
 * Since API 1.3.0.
 */
export declare function resolverConfiguracion(configuracion: unknown, opciones?: OpcionesResolucion): ConfiguracionResuelta;

/** Not implemented yet: throws Error('crearPreview no implementado'). */
export declare function crearPreview(canvas: HTMLCanvasElement, definicionGrafica: unknown, opciones?: OpcionesPreview): ManejadorPreview;
