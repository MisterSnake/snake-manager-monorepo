import { TemplateUse } from './models/templateUse';
import { containsTemplateUse, hasKeys, isTemplateUse, templatedKeys, unknownKeys, withTemplated, withUnknownKeys } from './utils';

describe('template uses', () => {
  const forms = {
    name: { template: 'speed' },
    nameWithOverride: { template: 'fruit', y: 9 },
    parametersAndOverride: { template: { template_name: 'fruit', points: 50 }, x: 7, t_repeat: 3 },
    base: { base_template: { template_name: 'retry', times: 2 } },
    complement: { x: 9, t_complement: [{ template: 't1' }, { template: 't2', z: 3 }, { z: 4 }] },
    randomOrder: { t_random_order: [{ x: 1 }, { template: 'fruit' }] },
    unreadable: { template: 5, a: 1 }
  };

  it('recognises the four forms and nothing else', () => {
    for (const value of Object.values(forms)) {
      expect(isTemplateUse(value)).toBe(true);
    }
    for (const value of [null, 5, 'template', [{ template: 'a' }], { template_name: 'a' }, { t_repeat: 2 }, {}]) {
      expect(isTemplateUse(value)).toBe(false);
    }
  });

  it('saves every form exactly as loaded', () => {
    for (const value of Object.values(forms)) {
      expect(TemplateUse.fromConfiguration(value)!.getSnakeParams()).toEqual(value);
    }
    expect(TemplateUse.fromConfiguration({ x: 1 })).toBeNull();
  });

  it('reads the name, parameters, overrides and base flag', () => {
    const use = TemplateUse.fromConfiguration(forms.parametersAndOverride)!;
    expect(use).toMatchObject({ form: 'template', name: 'fruit', withParameters: true, parameters: { points: 50 }, overrides: { x: 7, t_repeat: 3 } });
    expect(use.base).toBe(false);

    expect(TemplateUse.fromConfiguration(forms.base)!).toMatchObject({ base: true, name: 'retry', parameters: { times: 2 } });
    expect(TemplateUse.fromConfiguration(forms.name)!).toMatchObject({ name: 'speed', withParameters: false, overrides: {} });
    expect(TemplateUse.fromConfiguration(forms.complement)!).toMatchObject({ form: 't_complement', name: null, overrides: { x: 9 } });
    expect(TemplateUse.fromConfiguration(forms.unreadable)!).toMatchObject({ name: null, raw: 5, overrides: { a: 1 } });
  });

  it('does not share objects with the loaded value', () => {
    const value = { template: { template_name: 'fruit', points: { a: 1 } }, on_eat: { add_score: 1 } };
    const use = TemplateUse.fromConfiguration(value)!;
    value.template.points.a = 2;
    value.on_eat.add_score = 2;

    expect(use.getSnakeParams()).toEqual({ template: { template_name: 'fruit', points: { a: 1 } }, on_eat: { add_score: 1 } });
  });

  it('picks out the templated keys a model owns, and puts them back on top', () => {
    const record = { game_speed: { template: 'speed' }, fruit_required: 3, appearance: { template: 'look' } };

    expect(templatedKeys(record, ['game_speed', 'fruit_required'])).toEqual({ game_speed: { template: 'speed' } });
    expect(withTemplated({ game_speed: null, fruit_required: 3 }, { game_speed: { template: 'speed' } }))
      .toEqual({ game_speed: { template: 'speed' }, fruit_required: 3 });
    expect(containsTemplateUse({ head: { x: 1, y: { template: 'row' } } })).toBe(true);
    expect(containsTemplateUse({ tail: [{ x: 1 }] })).toBe(false);
  });
});

describe('unknown keys', () => {
  it('copies only the keys that are not owned', () => {
    expect(unknownKeys({ a: 1, b: 2, c: null }, ['a'])).toEqual({ b: 2, c: null });
    expect(unknownKeys(5, ['a'])).toEqual({});
    expect(unknownKeys([1, 2], [])).toEqual({});
  });

  it('does not share objects with the input or between saves', () => {
    const record = { nested: { a: 1 } };
    const extra = unknownKeys(record, []);
    record.nested.a = 2;
    const built = withUnknownKeys({ b: 1 }, extra);
    (built.nested as { a: number }).a = 3;

    expect(extra).toEqual({ nested: { a: 1 } });
  });

  it('adds them after the built keys', () => {
    expect(Object.keys(withUnknownKeys({ b: 1 }, { a: 2 }))).toEqual(['b', 'a']);
    expect(hasKeys({})).toBe(false);
  });
});
