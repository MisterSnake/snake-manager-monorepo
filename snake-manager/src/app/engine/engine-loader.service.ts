import { Injectable, InjectionToken, inject } from '@angular/core';
import { ToastrService } from 'ngx-toastr';
import { environment } from '../../environments/environment';

export type SnakeEngine = typeof import('./snake-engine');

/** Major version of the engine contract described by snake-engine.d.ts. */
export const ENGINE_API_MAJOR = 1;

export class EngineLoadError extends Error {
  constructor(readonly reason: 'unavailable' | 'incompatible', message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'EngineLoadError';
  }
}

/** Runtime `import()` of the engine; a token so tests can replace it. */
export const ENGINE_IMPORTER = new InjectionToken<(url: string) => Promise<unknown>>('ENGINE_IMPORTER', {
  providedIn: 'root',
  factory: () => (url: string) => import(/* @vite-ignore */ url),
});

/** Loads the game engine on first use and reuses it afterwards. */
@Injectable({ providedIn: 'root' })
export class EngineLoaderService {
  private importEngine = inject(ENGINE_IMPORTER);
  private toastr = inject(ToastrService);
  private engine: Promise<SnakeEngine> | null = null;
  private version: string | null = null;

  /** `VERSION_API` of the loaded engine; null until it has loaded. */
  get apiVersion(): string | null {
    return this.version;
  }

  load(): Promise<SnakeEngine> {
    this.engine ??= this.fetchEngine().catch((error: EngineLoadError) => {
      this.engine = null; // allow a later retry
      this.toastr.warning(error.message, 'Game engine');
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
