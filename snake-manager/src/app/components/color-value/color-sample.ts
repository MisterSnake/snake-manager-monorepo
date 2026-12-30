import { inject, signal } from '@angular/core';
import { EngineLoaderService, GraphicsTools } from '../../engine/engine-loader.service';
import type { VariablesMotor } from '../../engine/snake-engine';
import { ColorSource, isFixedColor } from '../../models/colorFormula';
import { asRecord } from '../../utils';
import { toHex } from '../base-color/hex';

/** The `#rrggbb` of a colour or formula with these variables (null: the engine's examples); null while it is not known. */
export type ColorSampler = (color: unknown, variables: Partial<VariablesMotor> | null, sources?: readonly ColorSource[]) => string | null;

/** Samples as the engine (1.10.0 or later) calculates them; without it, only of fixed colours. Call it while a component is created. */
export function injectColorSampler(): ColorSampler {
  // what the engine gives stays out of signals
  let tools: GraphicsTools | null = null;
  const ready = signal(false);
  void inject(EngineLoaderService).loadGraphicsTools().then(found => {
    tools = found;
    ready.set(found?.resolverColor !== undefined);
  });
  return (color, variables, sources = []) => {
    if (isFixedColor(color)) {
      return toHex(color);
    }
    const result = ready() ? tools?.resolverColor?.(color, { muro: sources.includes('cell'), ...(variables !== null && { variables }) }) ?? null : null;
    return result === null ? null : toHex(asRecord(result));
  };
}
