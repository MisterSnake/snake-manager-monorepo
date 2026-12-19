import schema from './snake-engine.schema.json';
import { SchemaValidator } from './schema-validator';

describe('SchemaValidator (with the engine schema copy)', () => {
  const validator = new SchemaValidator(schema);
  const problems = (definition: string, value: unknown, partial = false) => validator.validate(definition, value, { partial });

  it('lists the node types of the schema', () => {
    expect(validator.definitions).toEqual(expect.arrayContaining(['fruit_item', 'fail_strategy', 'condition', 'action', 'map_section']));
    expect(validator.hasDefinition('fruit_item')).toBe(true);
    expect(validator.hasDefinition('nothing')).toBe(false);
    expect(problems('nothing', 5)).toEqual([]);
  });

  it('reports a negative margin at its path (spec: Invalid value)', () => {
    expect(problems('map_section', { default_strategy_item_fail: { retry: 2, margin: -1 } }))
      .toEqual([{ path: '/default_strategy_item_fail/margin', message: 'must be at least 0' }]);
    expect(problems('map_section', { default_strategy_item_fail: [{ retry: 2 }, { margin: -1 }] }))
      .toEqual([{ path: '/default_strategy_item_fail/1/margin', message: 'must be at least 0' }]);
  });

  it.each([
    ['condition', { verify_range: { value: 2 } }, [{ path: '/verify_range', message: 'needs min or max' }]],
    ['map_section', { game_speed: 50 }, [{ path: '/game_speed', message: 'must be at most 43' }]],
    ['global_section', { lives: 1.5 }, [{ path: '/lives', message: 'must be a whole number' }]],
    ['dimensions', { size_x: 3 }, [{ path: '/size_y', message: 'is required' }]],
    ['snake_head', { x: 1, y: 1, direction: 'north' }, [{ path: '/direction', message: 'must be one of: "up", "down", "left", "right"' }]],
    ['action', { global_condition_name: 'a', map_condition_name: 'b', set_value: 1 }, [{ path: '', message: 'matches more than one allowed form' }]],
    ['map_section', { walls: [] }, [{ path: '/walls', message: 'must have at least 1 item' }]],
    ['fruit_item', { on_eat: { add_score: 'lots' } }, [{ path: '/on_eat/add_score', message: 'is not one of the allowed forms' }]]
  ])('reports %s %j', (definition, value, expected) => {
    expect(problems(definition, value)).toEqual(expected);
  });

  it('accepts the documented forms and unknown keys', () => {
    const valid: [string, unknown][] = [
      ['item_limit', { max: true, use_weight: true }],
      ['fail_strategy_list', [{ retry: 3, margin: 6 }, { expand: true }, { another: { postpone: true, times: 2 } }]],
      ['item_conditions', { and: [{ verify_range: { value: { map_condition_name: 'keys' }, min: 3 } }, { is_not_true: { life_condition_name: 'hurt' } }], use_item_list_secuency: false }],
      ['fruit_item', { x: { from: 2, to: 6 }, y: 3, on_eat: { add_score: 50, enable_repeat: { quantity: 3, delay: 0 } }, _editor: { kind: 'x' } }],
      ['global_section', { difficulty: 2, lives: 3, finish_game_when: { quantity_maps: 3 }, snake: { size: 4 } }],
      ['map_section', { on_start: { set_conditions: { map_condition_name: 'door', set_value: false } }, appearance: { anything: 1 } }]
    ];
    for (const [definition, value] of valid) {
      expect(problems(definition, value), `${definition} ${JSON.stringify(value)}`).toEqual([]);
    }
  });

  it('validates a template body as a partial value, accepting template keys', () => {
    expect(problems('dimensions', { size_x: 3 }, true)).toEqual([]);
    expect(problems('fruit_item', { x: { template_parameter: 'x', default_value: 1 }, on_eat: { add_score: { template_parameter: 'points' } } }, true)).toEqual([]);
    expect(problems('fruit_item', { y: -1 }, true)).toEqual([{ path: '/y', message: 'is not one of the allowed forms' }]);
    expect(problems('action', { global_condition_name: 'a' }, true)).toEqual([]);
  });
});
