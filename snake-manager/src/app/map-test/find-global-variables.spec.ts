import { findGlobalVariables } from './find-global-variables';

const variable = (name: string) => ({ global_condition_name: name });
const inMap = (general: object, global?: object) =>
  ({ general_configurations: global && { general: global }, custom_maps: [{ general }] });
const find = (general: object, global?: object) => findGlobalVariables(inMap(general, global), 0);

describe('findGlobalVariables', () => {
  it('lists a number read by a fruit condition and a yes/no set by an event', () => {
    const map = {
      fruit_list: [{ conditions: { verify_range: { value: variable('keys'), min: 3 } } }],
      on_start: { set_conditions: [{ ...variable('door'), set_value: true }] }
    };

    expect(find(map)).toEqual([{ name: 'door', type: 'boolean' }, { name: 'keys', type: 'number' }]);
  });

  it.each([
    ['set to a number', { on_start: { set_conditions: [{ ...variable('v'), set_value: 2 }] } }, 'number'],
    ['increased', { on_die: { set_conditions: [{ ...variable('v'), set_value: { add: 1 } }] } }, 'number'],
    ['compared', { conditions: { compare_equal: [variable('v'), 1] } }, 'number'],
    ['inside a sum', { fruit_required: { add: [variable('v'), 1] } }, 'number'],
    ['used as a condition', { conditions: { and: [{ is_not_true: variable('v') }] } }, 'boolean'],
    ['used unclearly', { fruit_required: variable('v') }, 'number'],
    ['used both ways', { conditions: variable('v'), game_speed: { minus: variable('v') } }, 'number']
  ])('types a variable %s', (_, map, type) => {
    expect(find(map)).toEqual([{ name: 'v', type }]);
  });

  it('follows templates, from the map before the general configuration, and passes the context on', () => {
    const map = {
      define_templates: [{ template_name: 'open', template_value: variable('mapDoor') }],
      conditions: { and: [{ template: 'open' }, { template: { template_name: 'wrapper' } }] }
    };
    const global = {
      define_templates: [
        { template_name: 'open', template_value: variable('globalDoor') },
        { template_name: 'wrapper', template_value: { template: 'inner' } },
        { template_name: 'inner', template_value: variable('bonus') },
        { template_name: 'unused', template_value: variable('unused') }
      ]
    };

    expect(find(map, global)).toEqual([{ name: 'bonus', type: 'boolean' }, { name: 'mapDoor', type: 'boolean' }]);
  });

  it('stops at template cycles', () => {
    const map = {
      define_templates: [
        { template_name: 'a', template_value: { template: 'b', value: variable('v') } },
        { template_name: 'b', template_value: { template: 'a' } }
      ],
      on_start: { template: 'a' }
    };

    expect(find(map)).toEqual([{ name: 'v', type: 'number' }]);
  });

  it('includes the general configuration of every device, but not the other maps', () => {
    const adventure = {
      general_configurations: { mobile: { on_start: { set_conditions: [{ ...variable('shared'), set_value: 1 }] } } },
      custom_maps: [{ desktop: { conditions: variable('own') } }, { general: { conditions: variable('other') } }]
    };

    expect(findGlobalVariables(adventure, 0).map(v => v.name)).toEqual(['own', 'shared']);
  });

  it('finds none in a map without variables', () => {
    expect(find({ game_speed: 3 }, { lives: 2 })).toEqual([]);
  });
});
