import { buildVariableRegistry } from '../variables/variable-registry';

export interface GlobalVariable {
  name: string;
  type: 'number' | 'boolean';
}

/**
 * The global variables the map at `mapIndex` may read or set, sorted by name: in its own device sections, in the
 * general configuration it inherits from, and in the templates those refer to by name (see VariableRegistry).
 * Listing one the map does not end up using is harmless. A variable is yes/no only when every use that tells a type
 * says so.
 */
export function findGlobalVariables(adventure: object, mapIndex: number): GlobalVariable[] {
  return buildVariableRegistry(adventure).forMap(mapIndex)
    .filter(variable => variable.scope === 'global')
    .map((variable): GlobalVariable => ({
      name: variable.name,
      type: variable.uses.some(use => use.type === 'boolean') && !variable.uses.some(use => use.type === 'number') ? 'boolean' : 'number'
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
