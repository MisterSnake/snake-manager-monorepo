import { findGlobalVariables } from '../map-test/find-global-variables';
import { buildVariableRegistry } from './variable-registry';

describe('VariableRegistry', () => {
  it('gives a variable the same type with the current and the previous operation names, and with a calculation', () => {
    const forms = [{ add: 1 }, { add_to_value: 1 }, { subtract_from_value: 1 }, { multiply_value_by: 2 }, { minus: 1 }, '{{map_current_level}}'];

    for (const set_value of forms) {
      const registry = buildVariableRegistry({ general_configurations: { general: { on_start: { set_conditions: { global_condition_name: 'v', set_value } } } } });
      expect(registry.find('global', 'v')?.type, JSON.stringify(set_value)).toBe('number');
    }
  });

  it('suggests a map variable set by an item of the same map, with its type (spec: Suggesting a name)', () => {
    const adventure = {
      custom_maps: [
        { general: { fruit_list: [{ on_eat: { set_conditions: [{ map_condition_name: 'keys', set_value: { add: 1 } }] } }] } },
        { general: { on_start: { set_conditions: { map_condition_name: 'other', set_value: true } } } }
      ]
    };
    const registry = buildVariableRegistry(adventure);

    const suggestions = registry.suggestions(0).map(v => [v.scope, v.name, v.type]);
    expect(suggestions).toEqual([['map', 'keys', 'number']]);
    expect(registry.suggestions(1).map(v => v.name)).toEqual(['other']);
    expect(registry.suggestions().map(v => v.name)).toEqual(['keys', 'other']);
    expect(registry.find('map', 'keys')?.uses).toEqual([
      { map: 0, path: 'custom_maps[0].general.fruit_list[0].on_eat.set_conditions[0]', access: 'set', type: 'number' }
    ]);
  });

  it('flags a variable set to yes/no in one place and compared as a number in another (spec: Name used with two types)', () => {
    const adventure = {
      general_configurations: { general: { on_start: { set_conditions: [{ global_condition_name: 'gate', set_value: true }] } } },
      custom_maps: [{ general: { fruit_list: [{ conditions: { verify_range: { value: { global_condition_name: 'gate' }, min: 2 } } }] } }]
    };
    const gate = buildVariableRegistry(adventure).find('global', 'gate');

    expect(gate?.conflict).toBe(true);
    // the type of its first use
    expect(gate?.type).toBe('boolean');
    // both uses are reported, the map's own sections first
    expect(gate?.uses.filter(use => use.map === 0).map(use => [use.access, use.type])).toEqual([['read', 'number'], ['set', 'boolean']]);
  });

  it('lists a variable used only inside an item archetype, also in the map test (spec: Variable in an item archetype)', () => {
    const adventure = {
      general_configurations: {
        general: {
          define_templates: [
            { template_name: 'golden', template_value: { on_eat: { set_conditions: { global_condition_name: 'gold', set_value: { add: 5 } } } }, _editor: { kind: 'fruit_item' } },
            { template_name: 'unused', template_value: { on_eat: { set_conditions: { global_condition_name: 'never', set_value: 1 } } } }
          ]
        }
      },
      custom_maps: [{ general: { fruit_list: [{ template: 'golden', x: 3 }] } }, { general: { game_speed: 2 } }]
    };
    const registry = buildVariableRegistry(adventure);

    expect(registry.forMap(0).map(v => v.name)).toEqual(['gold']);
    expect(registry.find('global', 'gold')?.uses[0].path).toBe('custom_maps[0].general.fruit_list[0]<template golden>.on_eat.set_conditions');
    expect(registry.find('global', 'never')).toBeNull();
    expect(findGlobalVariables(adventure, 0)).toEqual([{ name: 'gold', type: 'number' }]);
    expect(findGlobalVariables(adventure, 1)).toEqual([]);
  });

  it('keeps the scopes apart and reads a variable with no telling use as untyped', () => {
    const adventure = {
      custom_maps: [{
        general: {
          on_die: { set_conditions: [{ life_condition_name: 'v', set_value: 0 }] },
          fruit_required: { global_condition_name: 'v' }
        }
      }]
    };
    const registry = buildVariableRegistry(adventure);

    expect(registry.variables.map(v => [v.scope, v.name, v.type])).toEqual([['global', 'v', null], ['life', 'v', 'number']]);
  });
});
