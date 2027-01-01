import { Injectable, InjectionToken, inject } from '@angular/core';
import { ToastrService } from 'ngx-toastr';
import { environment } from '../../environments/environment';
import { PreviewPlayback } from './preview-playback';
import { SchemaValidator } from './schema-validator';

export type SnakeEngine = typeof import('./snake-engine');

/** Major version of the engine contract described by snake-engine.d.ts. */
export const ENGINE_API_MAJOR = 1;

export class EngineLoadError extends Error {
  constructor(readonly reason: 'unavailable' | 'incompatible', message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'EngineLoadError';
  }
}

/** Minor version of the contract that adds `resolverConfiguracion` and publishes `snake-engine.schema.json`. */
export const CONFIGURATION_TOOLS_MINOR = 3;

/** Minor version of the contract that lets numeric fields hold an engine variable or a calculation. */
export const VARIABLES_MINOR = 5;

/** Minor version of the contract that adds the calculation operations beyond sums and products, and `alAviso`. */
export const OPERATIONS_MINOR = 6;

/** Minor version of the contract that draws graphics outside a game, checks them and lets them be written where they are used. */
export const GRAPHICS_MINOR = 8;

/** Minor version of the contract that adds the background's own colour, the graphic styles and the beveled block. */
export const STYLES_MINOR = 9;

/** Minor version of the contract that adds the colour formulas outside graphics' bodies, the generated colour of walls and `resolverColor`. */
export const COLOR_FORMULAS_MINOR = 10;

/** Minor version of the contract that draws a map outside a game (`dibujarMapa`). */
export const MAP_PICTURES_MINOR = 11;

/** Minor version of the contract that adds the settings of the game's own effects. */
export const EFFECT_SETTINGS_MINOR = 14;

/** The features that need a minor version of the engine; the editor warns once per session for each one in use. */
export const ENGINE_FEATURES = {
  variables: { minor: VARIABLES_MINOR, uses: 'game values or calculations' },
  operations: { minor: OPERATIONS_MINOR, uses: 'calculations such as "Kept between", "Rescaled", "Rounded" or "If"' },
  graphics: { minor: GRAPHICS_MINOR, uses: 'graphics written where they are used' },
  styles: { minor: STYLES_MINOR, uses: "a background with its own color, graphic styles, beveled blocks or the game's graphics with settings" },
  colorFormulas: { minor: COLOR_FORMULAS_MINOR, uses: 'colors made from others, the color or the outline of each wall, or lights and tints that only lighten' },
  mapPictures: { minor: MAP_PICTURES_MINOR, uses: 'pictures of maps' },
  effectSettings: { minor: EFFECT_SETTINGS_MINOR, uses: "settings of the game's own effects" }
} as const;
export type EngineFeature = keyof typeof ENGINE_FEATURES;

/** What the engine gives the editor to work with configurations: its template resolver and its schema. */
export interface ConfigurationTools {
  resolve: SnakeEngine['resolverConfiguracion'];
  validator: SchemaValidator;
}

/** What the engine gives the editor to show graphics. */
export type GraphicsTools = Pick<SnakeEngine, 'crearPreview' | 'crearPreviewPorDefecto' | 'resolverConfiguracion' | 'revisarGrafica' | 'variablesIniciales'>
  /** Only from engine 1.10.0. */
  & Partial<Pick<SnakeEngine, 'resolverColor'>>;

/** The schema's URL: next to the engine module (`/play/engine/` in production, the game's sources in development). */
export function schemaUrl(engineUrl: string): string {
  return engineUrl.slice(0, engineUrl.lastIndexOf('/') + 1) + 'snake-engine.schema.json';
}

/** Downloads the schema; a token so tests can replace it. */
export const SCHEMA_FETCHER = new InjectionToken<(url: string) => Promise<unknown>>('SCHEMA_FETCHER', {
  providedIn: 'root',
  factory: () => async (url: string) => {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return response.json() as Promise<unknown>;
  },
});

/** Runtime `import()` of the engine; a token so tests can replace it. */
export const ENGINE_IMPORTER = new InjectionToken<(url: string) => Promise<unknown>>('ENGINE_IMPORTER', {
  providedIn: 'root',
  factory: () => (url: string) => import(/* @vite-ignore */ url),
});

/** Loads the game engine on first use and reuses it afterwards. */
@Injectable({ providedIn: 'root' })
export class EngineLoaderService {
  private importEngine = inject(ENGINE_IMPORTER);
  private fetchSchema = inject(SCHEMA_FETCHER);
  private toastr = inject(ToastrService);
  private playback = inject(PreviewPlayback);
  private engine: Promise<SnakeEngine> | null = null;
  /** `engine`, warning on failure: what `load()` returns. */
  private loaded: Promise<SnakeEngine> | null = null;
  private version: string | null = null;
  private tools: Promise<ConfigurationTools | null> | null = null;
  private graphics: GraphicsTools | null = null;
  private featuresChecked = new Map<EngineFeature, Promise<void>>();

  /** `VERSION_API` of the loaded engine; null until it has loaded. */
  get apiVersion(): string | null {
    return this.version;
  }

  load(): Promise<SnakeEngine> {
    this.loaded ??= this.loadEngine().catch((error: unknown) => {
      this.loaded = null; // allow a later retry
      if (error instanceof Error) {
        this.toastr.warning(error.message, 'Game engine');
      }
      throw error;
    });
    return this.loaded;
  }

  /**
   * The template resolver and the schema, from engine 1.3.0 or later. Null when they are not available (no engine,
   * an older one, or no schema): the editor then keeps loading, editing and saving, without template previews,
   * template-based items on the board or validation, and says so once. Loaded once per session.
   */
  loadConfigurationTools(): Promise<ConfigurationTools | null> {
    this.tools ??= this.fetchConfigurationTools().catch((error: unknown) => {
      const reason = error instanceof Error ? error.message : 'The game engine could not be loaded.';
      this.toastr.warning(`${reason} Template previews and checking the configuration are unavailable.`, 'Game engine');
      return null;
    });
    return this.tools;
  }

  /**
   * What drawing graphics needs, from engine 1.8.0 or later; null with an older engine or none. It does not warn: each
   * preview says that it cannot be shown. Always the same object; its previews stop while a game is open (`PreviewPlayback`).
   */
  async loadGraphicsTools(): Promise<GraphicsTools | null> {
    try {
      const engine = await this.loadEngine();
      if (Number(engine.VERSION_API.split('.')[1]) < GRAPHICS_MINOR) {
        return null;
      }
      this.graphics ??= this.playback.wrap(engine);
      return this.graphics;
    } catch {
      return null;
    }
  }

  /** Draws a map on a canvas, from engine 1.11.0 or later; null with an older engine or none. It does not warn. */
  async loadMapPictures(): Promise<SnakeEngine['dibujarMapa'] | null> {
    return await this.supports('mapPictures') ? (await this.loadEngine()).dibujarMapa : null;
  }

  /** Whether the engine has a feature; false without one. It does not warn. */
  async supports(feature: EngineFeature): Promise<boolean> {
    try {
      return Number((await this.loadEngine()).VERSION_API.split('.')[1]) >= ENGINE_FEATURES[feature].minor;
    } catch {
      return false;
    }
  }

  /**
   * For an adventure that uses a feature of the engine (see `ENGINE_FEATURES`): says once per session and feature when
   * the installed game is older than the engine that added it, or missing, and so ignores it. The editor keeps editing
   * and saving what the adventure uses.
   */
  warnIfUnsupported(feature: EngineFeature): Promise<void> {
    const { minor, uses } = ENGINE_FEATURES[feature];
    if (!this.featuresChecked.has(feature)) {
      this.featuresChecked.set(feature, this.loadEngine().then(
        engine => Number(engine.VERSION_API.split('.')[1]) >= minor ? null : `this one is ${engine.VERSION_API}`,
        () => 'it could not be loaded'
      ).then(problem => {
        if (problem !== null) {
          this.toastr.warning(`This adventure uses ${uses}, which need game engine 1.${minor}.0 or later (${problem}). `
            + 'The game installed does not use them; they are saved unchanged.', 'Game engine');
        }
      }));
    }
    return this.featuresChecked.get(feature)!;
  }

  private async fetchConfigurationTools(): Promise<ConfigurationTools> {
    const engine = await this.loadEngine();
    const version = engine.VERSION_API;
    if (Number(version.split('.')[1]) < CONFIGURATION_TOOLS_MINOR || typeof engine.resolverConfiguracion !== 'function') {
      throw new Error(`They need game engine 1.${CONFIGURATION_TOOLS_MINOR}.0 or later (this one is ${version}).`);
    }
    let schema: unknown;
    try {
      schema = await this.fetchSchema(schemaUrl(environment.engineUrl));
    } catch (cause) {
      throw new Error('The configuration schema could not be loaded.', { cause });
    }
    return { resolve: engine.resolverConfiguracion, validator: new SchemaValidator(schema) };
  }

  /** The engine, imported once; a failed import is retried on the next call. */
  private loadEngine(): Promise<SnakeEngine> {
    this.engine ??= this.fetchEngine().catch((error: unknown) => {
      this.engine = null; // allow a later retry
      throw error;
    });
    return this.engine;
  }

  private async fetchEngine(): Promise<SnakeEngine> {
    let engine: Partial<SnakeEngine>;
    try {
      engine = await this.importEngine(environment.engineUrl) as Partial<SnakeEngine>;
    } catch (cause) {
      throw new EngineLoadError('unavailable', 'The game engine could not be loaded.', { cause });
    }
    const version = engine.VERSION_API;
    if (Number(version?.split('.')[0]) !== ENGINE_API_MAJOR) {
      throw new EngineLoadError('incompatible',
        `Incompatible game engine version ${version ?? 'unknown'} (expected ${ENGINE_API_MAJOR}.x).`);
    }
    this.version = version ?? null;
    return engine as SnakeEngine;
  }
}
