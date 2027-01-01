// Public contract of the game engine (/play/engine/snake-engine.js), copied from the game's release.
// Do not edit by hand: when the major VERSION_API changes, copy the new file and update
// ENGINE_API_MAJOR in engine-loader.service.ts. Matches engine API 1.14.0; snake-engine.schema.json is copied from the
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
   * Called when the player asks to leave the game (API 1.12.0), at most once per message: during a pause, or behind the
   * messages of a lost game or a cleared adventure, except with `singleMap`. The player presses Esc, which in full screen
   * is noticed by the end of full screen, or on touch devices touches a button. The host closes the game with
   * `destruir()`; if it does not, the message stays open. Leaving does not call `alTerminar`, which at the end of a game
   * was already called when its message appeared. Without this option no message offers to leave and Esc does nothing.
   */
  alSalir?: () => void;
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

/** What a graphic is drawn for. It decides what `conditions` can tell apart and whether `{{x}}` and `{{y}}` have a value. */
export type TipoGrafica = 'snake_head' | 'snake_body' | 'item' | 'enemy' | 'wall' | 'effect';

export type DireccionGrafica = 'up' | 'down' | 'left' | 'right';
export type EstadoGrafica = 'normal' | 'poisoned' | 'burned' | 'frozen' | 'electrocuted' | 'dead' | 'death' | 'initial' | 'any';
export type AccionGrafica = 'moving' | 'normal' | 'eating' | 'eat_fruit' | 'crashing_wall' | 'crashing_enemy' | 'initialization' | 'nothing' | 'any';

export interface ColorMapa {
  red: number;
  green: number;
  blue: number;
}

/** Values of the engine variables by name, without braces. The `current_*` ones only have a value while playing. */
export interface VariablesMotor {
  game_is_mobile: boolean;
  game_chosen_difficulty: number;
  game_base_difficulty_index: number;
  game_difficulty_increase_per_level_index: number;
  game_map_required: number;
  map_current_level: number;
  map_difficulty_index: number;
  map_base_color: ColorMapa;
  map_color_variation: number;
  /** The colour the background has, also when it comes from `map_base_color` (API 1.9.0). As an option, left out, it is calculated. */
  map_background_base_color: ColorMapa;
  /** API 1.9.0. */
  map_background_color_variation: number;
  map_x_dimension: number;
  map_y_dimension: number;
  /** Milliseconds of a turn. */
  map_speed: number;
  map_minimum_wall_percentage: number;
  map_minimum_fruit_required: number;
  map_minimum_normal_enemy_required: number;
  map_minimum_random_enemy_required: number;
  map_initial_snake_length: number;
  map_required_fruits: number;
  map_simultaneous_fruit: number;
  map_enemy_number: number;
}

/** An amount of a formula, or a channel of its colours: a number, a variable such as `"{{map_current_level}}"` or a calculation of the configuration. */
export type CantidadColor = number | string | Record<string, unknown>;

/** A colour inside a formula. */
export type OperandoColor = { red?: CantidadColor; green?: CantidadColor; blue?: CantidadColor } | FormulaColor | string;

/** A colour made from others by one operation (API 1.10.0). An amount out of range is brought to the nearest limit. */
export type FormulaColor =
  /** Mixed with white: 0 to 100, 10 when left out. */
  | { light: { color: OperandoColor; quantity?: CantidadColor } }
  /** Mixed with black: 0 to 100, 10 when left out. */
  | { darken: { color: OperandoColor; quantity?: CantidadColor } }
  /** From the first colour to the second: 0 to 100, 50 when left out. */
  | { bring_closer: { color1: OperandoColor; color2: OperandoColor; percentage?: CantidadColor } }
  /** Its channels moved away from their average (50 when left out), up to `cut_percentage` of 255 (100 when left out). */
  | { accentuate: { color: OperandoColor; percentage?: CantidadColor; cut_percentage?: CantidadColor } }
  /** Added to each channel: -255 to 255. */
  | { offset_channels: { color: OperandoColor; quantity: CantidadColor } }
  /** The hue turned; 180 is the opposite colour. */
  | { rotate_hue: { color: OperandoColor; degrees: CantidadColor } }
  /** More colour or less: -100, a grey, to 100. */
  | { saturate: { color: OperandoColor; quantity: CantidadColor } }
  /** Channel by channel, divided by 255. */
  | { multiply_colors: { color1: OperandoColor; color2: OperandoColor } }
  /** The first colour under a light of the second one, which only lightens it: 0 to 100, 100 when left out. */
  | { screen_colors: { color1: OperandoColor; color2: OperandoColor; percentage?: CantidadColor } };

/**
 * A colour of a setting: channels left out are 0. Or a colour variable, such as `"{{map_base_color}}"`, or a formula (API 1.10.0). In the
 * walls, `"{{cell_generated_color}}"` is the colour generated for each one.
 */
export type ColorAjuste = Partial<ColorMapa> | FormulaColor | string;

/**
 * A light, mixed into the colour of a sphere by `intensity` (0 to 100; 100 when left out). `blend`: 'screen', the default,
 * only lightens; 'normal' moves the colour toward the light and can darken: what every light does before API 1.10.0, which has no `blend`
 * nor a colour in `color`.
 */
export type LuzEsfera = (Partial<ColorMapa> & MezclaLuz) | ({ color: ColorAjuste } & MezclaLuz) | FormulaColor | string;

export interface MezclaLuz {
  intensity?: number;
  blend?: 'screen' | 'normal';
}

/** A tint of one side of a beveled block: an amount added to each channel (-255 to 255), or a colour mixed by `intensity`. `blend` (API 1.10.0): 'normal', the default, moves the side toward the colour; 'screen' only lightens. */
export type TinteBisel = { direction: DireccionGrafica; lighten: number } | { direction: DireccionGrafica; color: ColorAjuste; intensity?: number; blend?: 'normal' | 'screen' };

export interface EstiloBloques {
  /** Width of each side in percent of the block: 0 to 50. */
  beveled_proportion?: number;
  bevel_composition?: TinteBisel[];
}

export interface EstiloMuros extends EstiloBloques {
  /** That of the map (`base_color`) when left out. It changes only the walls. */
  color?: ColorAjuste;
  /** The line around each wall: black when left out (API 1.10.0). */
  border_color?: ColorAjuste;
  /** 0 to 100, border included. */
  size?: number;
  /** 0 to 100. */
  transparency?: number;
}

/** The content of `appearance.graphic_styles` (API 1.9.0). A value out of range is brought to the nearest limit; a wrong one is ignored. */
export interface EstilosGraficos {
  spheres?: {
    light_colors?: LuzEsfera[];
    /** Circles of a sphere of size 100: 1 to 100. */
    softness?: number;
    /** Where the highlight is: 0 to 360 degrees, clockwise, 0 to the right. */
    degradation_direction?: number;
  };
  beveled_blocks?: EstiloBloques;
  /** The game's own walls. */
  walls?: EstiloMuros;
}

/**
 * The content of a `default_graphic` (API 1.9.0). Each place reads its own: `color`, `light_colors` and `softness` the
 * snake, the enemies and the item; `eyes_color` and `pupils_color` the head and the enemies; `turns_per_lap` the enemies; `leaves_color`
 * and `stem_color` the item; `color` and those of `EstiloMuros` the walls; those of `ParametrosEfectoPorDefecto` the effects. The schema has
 * the usual value of each one.
 */
export interface ParametrosGraficaPorDefecto extends EstiloMuros, ParametrosEfectoPorDefecto {
  color?: ColorAjuste;
  eyes_color?: ColorAjuste;
  pupils_color?: ColorAjuste;
  leaves_color?: ColorAjuste;
  stem_color?: ColorAjuste;
  light_colors?: LuzEsfera[];
  softness?: number;
  /** Turns that the spheres of an enemy take to go around once: 1 to 100. */
  turns_per_lap?: number;
}

/**
 * The settings that only the default effects have (API 1.14.0). They also read `transparency`, and `size` as a percentage from 1 to 200; those
 * of a crash with an enemy and of eating, `color`, `light_colors` and `softness`; that of a crash with a wall, `border_color`.
 */
export interface ParametrosEfectoPorDefecto {
  /** Whole turns that it lasts: 1 to 100. */
  duration?: number;
  /** Cells that the burst travels: 0 to 10. */
  reach?: number;
  /** Directions in which it spreads, evenly spaced from the one that goes up: 1 to 16. */
  rays?: number;
  /** Degrees that the burst turns until it ends, clockwise when positive: -720 to 720. */
  rotation?: number;
  movement?: 'slow_down' | 'steady' | 'speed_up';
  /** Percent of its duration from which it fades out: 0 to 100, and 100 does not fade. */
  fade_from?: number;
  /** Crash with a wall: the colours its stars take in turn, 1 to 12. */
  colors?: ColorAjuste[];
  /** Crash with a wall: points of each star, 3 to 12. */
  points?: number;
}

export interface OpcionesRevision {
  /** Default 'item'. */
  tipo?: TipoGrafica;
  /** Values of the engine variables; each one not given has a sample value. */
  variables?: Partial<VariablesMotor>;
}

export type CodigoProblema =
  /** No `animation`, or no frame that can be drawn. */
  | 'estructura'
  /** A value the engine would replace with a default. */
  | 'valor_no_valido'
  /** A key the engine would ignore. */
  | 'clave_desconocida'
  /** A variable that does not exist or that graphics cannot use. */
  | 'variable_no_disponible'
  /** In a type other than 'wall': `{{x}}` or `{{y}}`, a notice, where it is 0; `{{cell_generated_color}}`, an error (API 1.10.0). */
  | 'celda_no_disponible'
  /** Over a limit; `detalle` has the limits. A game uses the default graphic instead. */
  | 'limite_superado'
  | 'no_compila'
  /** Notice: it is drawn outside its cell (not given for effects). */
  | 'sobresale';

export interface ProblemaGrafica {
  codigo: CodigoProblema;
  /** 'error': the graphic cannot be used as written. 'aviso': it can. */
  gravedad: 'error' | 'aviso';
  /** Path in the definition, such as `animation[2].sphere.size`; '' is the whole definition. */
  ruta: string;
  /** A short explanation in English. */
  detalle: string;
}

export interface ResultadoRevision {
  /** False when some problem is an error. */
  valida: boolean;
  /** False when nothing in it changes over time, and when it is not valid. */
  animada: boolean;
  problemas: ProblemaGrafica[];
}

export interface OpcionesPreview extends OpcionesRevision {
  /** Side of a cell, in CSS pixels. Default 40. */
  pxCelda?: number;
  /** Detail of volumes. Default 40. */
  calidad?: number;
  /** The canvas has at most this many pixels for each CSS pixel. Default 2. */
  dprMaximo?: number;
  /** Default true. */
  autoReproducir?: boolean;
  /**
   * The situation shown. By default 'right', 'normal' and 'moving', except what an entity of that type does not tell its
   * graphic in a game: the direction of items, walls and effects, and the state of enemies.
   */
  direccion?: DireccionGrafica;
  estado?: EstadoGrafica;
  accion?: AccionGrafica;
  /** Side of the square of cells shown, with the graphic in the middle. Default 1, or 11 for an effect. */
  celdas?: number;
  /** The styles to draw it with (API 1.9.0). Default none. */
  estilos?: EstilosGraficos;
}

export interface ManejadorPreview {
  /** What `revisarGrafica` says of the definition shown. With an error the canvas is empty. */
  readonly problemas: ProblemaGrafica[];
  reproducir(): void;
  pausar(): void;
  /** Shows another definition or situation. The options not given keep their value. */
  actualizar(definicionGrafica: unknown, opciones?: OpcionesPreview): void;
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
 */
export declare function resolverConfiguracion(configuracion: unknown, opciones?: OpcionesResolucion): ConfiguracionResuelta;

export interface OpcionesVariables {
  /** Map (1 = first). Default 1. */
  mapa?: number;
  /** Default 'desktop'. */
  dispositivo?: Dispositivo;
}

/**
 * The engine variables as they are when that map starts on that device (API 1.8.0). What a game draws at random, such as
 * the colour of a map without `base_color`, is one possible draw. A mounted game is not affected.
 */
export declare function variablesIniciales(configuracion: unknown, opciones?: OpcionesVariables): Partial<VariablesMotor>;

export interface OpcionesMapa {
  /** Map (1 = first). Default 1. */
  mapa?: number;
  /** Default 'desktop'. It chooses the sections that are read, not the size nor the detail. */
  dispositivo?: Dispositivo;
  /** Most pixels that the picture can have, across and down. Default 800 and 500. */
  ancho?: number;
  alto?: number;
}

/**
 * Draws the board of a map on a canvas as a game shows it when the map starts (API 1.11.0): background, walls, snake, enemies and items,
 * without score, buttons or messages. The canvas ends with the proportions of the board, as large as fits in `ancho` x `alto`, whatever the
 * window and the screen are. What a game decides at random is different in each call. Without a configuration, or for a level without a map
 * of its own, the map is generated. It ends before returning; a mounted game and the document are not affected.
 * When the map cannot be drawn it throws, and the canvas keeps what it had.
 */
export declare function dibujarMapa(canvas: HTMLCanvasElement, configuracion?: unknown, opciones?: OpcionesMapa): void;

export interface OpcionesColor {
  /** Values of the engine variables; each one not given has a sample value. */
  variables?: Partial<VariablesMotor>;
  /** True: the place is a wall, where `{{cell_generated_color}}` has a value: an example, always the same for the same variables. */
  muro?: boolean;
}

/**
 * The colour that a colour, a colour variable or a formula gives (API 1.10.0). Null when it cannot be read, when it depends on time or
 * chance, and when it uses `{{cell_generated_color}}` without `muro`. It never throws, and a mounted game is not affected.
 */
export declare function resolverColor(color: unknown, opciones?: OpcionesColor): ColorMapa | null;

/**
 * Whether a game can use a graphic as written, and what is wrong with it (API 1.8.0), without drawing it. The definition
 * is an object with `animation`, with its templates already applied (`resolverConfiguracion`). It never throws.
 * In a preview, `{{cell_generated_color}}` is the example of `resolverColor`.
 */
export declare function revisarGrafica(definicionGrafica: unknown, opciones?: OpcionesRevision): ResultadoRevision;

/**
 * Draws and animates a graphic on a canvas, whose size it sets (API 1.8.0). The definition is as in `revisarGrafica`.
 * There can be many at once, also during a game. An effect starts again when it ends. Call `destruir` when it is no longer shown.
 */
export declare function crearPreview(canvas: HTMLCanvasElement, definicionGrafica: unknown, opciones?: OpcionesPreview): ManejadorPreview;

/** A place of `graphic_defaults`: an element and its role. */
export type LugarGrafica =
  | 'snake.head' | 'snake.body' | 'item.entity' | 'normal_enemy.entity' | 'erratic_enemy.entity' | 'walls.entity'
  | 'item.on_eat' | 'walls.on_player_crash' | 'normal_enemy.on_player_crash' | 'erratic_enemy.on_player_crash';

/**
 * Draws and animates what the game shows in that place when no graphic is chosen (API 1.8.0), on a canvas whose size it
 * sets. The wall has the colour of `variables`; an enemy, larger than its cell in a game, is reduced to fit. By default it shows 1 cell, 5 for a crash and
 * 11 for an eaten item, or as many more as the settings of the effect need. An effect lasts the turns it does in a game (10 without settings), or 0.6 s when that is shorter. The snake's head and the enemies look to
 * `direccion` ('right' by default). Null for a place that does not exist. A mounted game
 * is not affected. `estilos` and `parametros`, the content of its `default_graphic`, need API 1.9.0, and 1.14.0 those
 * of an effect.
 */
export declare function crearPreviewPorDefecto(
  canvas: HTMLCanvasElement, lugar: LugarGrafica,
  opciones?: Pick<OpcionesPreview, 'pxCelda' | 'dprMaximo' | 'celdas' | 'autoReproducir' | 'variables' | 'direccion' | 'estilos'> & { parametros?: ParametrosGraficaPorDefecto }
): Pick<ManejadorPreview, 'reproducir' | 'pausar' | 'destruir'> | null;
