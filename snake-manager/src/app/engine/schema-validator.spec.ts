import schema from './snake-engine.schema.json';
import { SchemaValidator } from './schema-validator';
import { sampleGraphic, stubGraphics } from '../../testing/graphics';
import { asRecord } from '../utils';
import { resolveGraphic } from './graphic-resolution';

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

  it('validates the generation settings, in and out of range', () => {
    expect(problems('map_section', {
      minimum_wall_percentage: 6, wall_estimated_difficulty: 150, walls_appearance_probability: 0, color_variation: 255,
      minimum_fruit_required: 20, difficulty_index: 5000, base_color: { red: 128, green: 64, blue: 192 }
    })).toEqual([]);
    expect(problems('map_section', { walls_appearance_probability: 250, minimum_fruit_required: 25, base_color: { red: 300 } })).toEqual([
      { path: '/minimum_fruit_required', message: 'must be at most 20' },
      { path: '/walls_appearance_probability', message: 'must be at most 200' },
      { path: '/base_color/red', message: 'must be at most 255' }
    ]);
    expect(problems('global_section', { base_difficulty_index: -1 })).toEqual([{ path: '/base_difficulty_index', message: 'must be at least 0' }]);
  });

  it('accepts the new action names, engine variables and calculations', () => {
    expect(problems('action', { map_condition_name: 'keys', set_value: { add_to_value: 1 } })).toEqual([]);
    expect(problems('fruit_item', { x: { add: ['{{map_x_dimension}}', -1] }, y: '{{map_current_level}}' })).toEqual([]);
    expect(problems('map_section', { game_speed: '{{nothing}}' })).toEqual([{ path: '/game_speed', message: 'is not one of the allowed forms' }]);
  });

  it('accepts the documented forms and unknown keys', () => {
    const valid: [string, unknown][] = [
      ['item_limit', { max: true, use_weight: true }],
      ['fail_strategy_list', [{ retry: 3, margin: 6 }, { expand: true }, { another: { postpone: true, times: 2 } }]],
      ['item_conditions', { and: [{ verify_range: { value: { map_condition_name: 'keys' }, min: 3 } }, { is_not_true: { life_condition_name: 'hurt' } }], use_item_list_secuency: false }],
      ['fruit_item', { x: { from: 2, to: 6 }, y: 3, on_eat: { add_score: 50, enable_repeat: { quantity: 3, delay: 0 } }, _editor: { kind: 'x' } }],
      ['global_section', { difficulty: 2, lives: 3, finish_game_when: { quantity_maps: 3 }, snake: { size: 4 } }],
      ['map_section', { on_start: { set_conditions: { map_condition_name: 'door', set_value: false } }, anything: 1 }]
    ];
    for (const [definition, value] of valid) {
      expect(problems(definition, value), `${definition} ${JSON.stringify(value)}`).toEqual([]);
    }
  });

  it('validates a template body as a partial value, accepting template keys', () => {
    expect(problems('dimensions', { size_x: 3 }, true)).toEqual([]);
    expect(problems('fruit_item', { x: { template_parameter: 'x', default_value: 1 }, on_eat: { add_score: { template_parameter: 'points' } } }, true)).toEqual([]);
    expect(problems('fruit_item', { y: -1 }, true)).toEqual([{ path: '/y', message: 'must be at least 0' }]);
    expect(problems('action', { global_condition_name: 'a' }, true)).toEqual([]);
  });

  describe('graphics', () => {
    const TYPES = ['graphic_snake_head', 'graphic_snake_body', 'graphic_item', 'graphic_enemy', 'graphic_wall', 'graphic_effect'];

    it('uses no keyword the validator does not know', () => {
      const known = ['$ref', 'description', 'default', 'deprecated', 'type', 'enum', 'const', 'minimum', 'maximum', 'exclusiveMinimum', 'minLength', 'minItems',
        'maxItems', 'minProperties', 'maxProperties', 'required', 'properties', 'additionalProperties', 'items', 'pattern', 'not', 'allOf', 'anyOf', 'oneOf', 'if', 'then'];
      const used = new Set<string>();
      const walk = (node: unknown): void => {
        for (const [key, value] of Object.entries(asRecord(node))) {
          used.add(key);
          if (key === 'default' || key === 'const') {
            continue;
          }
          if (key === 'properties') {
            Object.values(asRecord(value)).forEach(walk);
          } else if (Array.isArray(value)) {
            value.forEach(walk);
          } else {
            walk(value);
          }
        }
      };
      Object.entries(schema.$defs).filter(([name]) => name.startsWith('graphic')).forEach(([, node]) => walk(node));
      expect([...used].filter(key => !known.includes(key))).toEqual([]);
    });

    it.each(TYPES)('accepts a valid %s, as a template and resolved', type => {
      const { template, inner_templates } = sampleGraphic(type);
      expect(problems(type, template, true)).toEqual([]);
      expect(problems(type, resolveGraphic(template, inner_templates, {}, stubGraphics().tools.resolverConfiguracion))).toEqual([]);
    });

    it.each(TYPES)('finds what is wrong in a %s', type => {
      const shape = (circle: object, more = {}) => ({ animation: [{ circle, ...more }] });
      expect(problems(type, { duration: 2 })).toEqual([{ path: '/animation', message: 'is required' }]);
      expect(problems(type, { ...shape({}), images: [] })).toEqual([{ path: '/images', message: 'is not a key the game knows' }]);
      expect(problems(type, { animation: [{ triangle: {} }] }, true)).toEqual([{ path: '/animation/0/triangle', message: 'is not a key the game knows' }]);
      expect(problems(type, shape({ size: { easing_function: { type: 'linear', relative_period: 0 } } })).length).toBeGreaterThan(0);
      expect(problems(type, shape({ size: { abs: 1, f_sqrt: 2 } })).length).toBeGreaterThan(0);
      expect(problems(type, shape({ size: { random: [1, 2, 3] } })).length).toBeGreaterThan(0);
      expect(problems(type, shape({ size: { f_sqrt: false } })).length).toBeGreaterThan(0);
      expect(problems(type, shape({}, { position: {} })).length).toBeGreaterThan(0);
    });
  });
});
