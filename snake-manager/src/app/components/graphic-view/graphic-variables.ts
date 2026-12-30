import { Signal, computed, effect, inject, signal, untracked } from '@angular/core';
import type { EstilosGraficos, VariablesMotor } from '../../engine/snake-engine';
import { AdventureContext } from '../../variables/adventure-context';
import { SectionContext } from '../section-parameters/section-context';

/**
 * The styles a graphic is drawn with: those in effect in the section being edited; null outside an adventure. Call it
 * while a component is created.
 */
export function injectGraphicStyles(): Signal<EstilosGraficos | null> {
  return inject(SectionContext, { optional: true })?.graphicStyles ?? signal(null);
}

/**
 * The variables a graphic is drawn with: those of the map and device being edited, with its base colour and that of its background as being edited
 * (`values` null: the engine's samples); null until they are known. Call it while a component is created.
 */
export function injectGraphicVariables(): Signal<{ values: Partial<VariablesMotor> | null } | null> {
  const adventure = inject(AdventureContext, { optional: true });
  const section = inject(SectionContext, { optional: true });
  if (adventure === null) {
    return signal({ values: null });
  }
  const variables = signal<{ values: Partial<VariablesMotor> | null } | null>(null);
  let runs = 0;
  effect(() => {
    // calculated again after each load and save
    adventure.expanded();
    const { mapIndex, device } = section?.place() ?? { mapIndex: null, device: 'general' as const };
    const run = ++runs;
    untracked(() => void adventure.graphicVariables(mapIndex, device).then(values => {
      if (run === runs) {
        variables.set({ values });
      }
    }));
  });
  return computed(() => {
    const known = variables();
    const color = section?.baseColor() ?? null;
    const background = section?.backgroundColor() ?? null;
    return known === null || color === null && background === null ? known
      : { values: { ...known.values, ...(color !== null && { map_base_color: color }), ...(background !== null && { map_background_base_color: background }) } };
  });
}
