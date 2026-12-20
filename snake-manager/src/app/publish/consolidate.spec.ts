import { firstValueFrom, of } from 'rxjs';
import type { SnakeEngine } from '../engine/engine-loader.service';
import { UserTemplate } from '../models/userTemplate';
import { asRecord } from '../utils';
import { consolidate, loadUsedTemplates, userReferences } from './consolidate';

type Resolve = SnakeEngine['resolverConfiguracion'];

describe('consolidate (spec: public-templates, Consolidation of user templates)', () => {
  /** A resolver that returns the throwaway map's section as it received it, and records the input. */
  function fakeResolver() {
    const inputs: unknown[] = [];
    const resolve = vi.fn<Resolve>(configuration => {
      inputs.push(structuredClone(configuration));
      const maps = asRecord(configuration)['custom_maps'] as unknown[];
      return { general_configurations: {}, custom_map: { general: asRecord(asRecord(maps[0])['general']) } };
    });
    return { resolve, inputs };
  }

  const used = new Map<string, unknown>([
    ['safe', [{ retry: { template_parameter: 'tries' }, t_repeat: 2 }]]
  ]);
  const body = {
    x: { template_parameter: 'col' },
    t_repeat: 3,
    fail: { user_template: { template_name: 'safe', tries: 7 } },
    conditions: { t_random_order: [1, 2] },
    other: { public_template: 'p1' }
  };

  it('hides what must survive from the engine and restores it', () => {
    const { resolve, inputs } = fakeResolver();
    const result = consolidate('fruit_item', body, used, resolve);

    const sent = JSON.stringify(inputs[0]);
    expect(sent).not.toContain('user_template');
    expect(sent).not.toContain('"t_repeat"');
    expect(sent).not.toContain('"t_random_order"');
    // the used template's parameter stays visible, the body's own one does not
    expect(sent).toContain('"template_parameter":"tries"');
    expect(sent).not.toContain('"template_parameter":"col"');
    expect(sent).toContain('"template":{"template_name":"__ut_safe","tries":7}');
    expect(sent).toContain('"template_name":"__ut_safe","template_value"');
    // the fake resolver leaves the use in place; everything hidden comes back
    expect(result).toEqual({ ...body, fail: { template: { template_name: '__ut_safe', tries: 7 } } });
  });

  it('places a failure strategy list where the game reads it', () => {
    const { resolve, inputs } = fakeResolver();
    expect(consolidate('fail_strategy_list', [{ retry: 1 }], used, resolve)).toEqual([{ retry: 1 }]);
    expect(JSON.stringify(inputs[0])).toContain('"default_strategy_item_fail":[{"retry":1}]');
  });

  it('sends a body without references unchanged, without the engine', () => {
    const plain = { x: { template_parameter: 'col' }, fail: { public_template: 'p1' } };
    expect(consolidate('fruit_item', plain, new Map(), null)).toEqual(plain);
  });

  it('stops when the engine is needed and missing', () => {
    expect(() => consolidate('fruit_item', body, used, null)).toThrow(/engine/);
  });

  it('loads the templates reached through other templates, once each', async () => {
    const library: Record<string, unknown> = { a: { fail: { user_template: 'b' }, y: { user_template: 'b' } }, b: [] };
    const asked: string[][] = [];
    const load = (ids: readonly string[]) => {
      asked.push([...ids]);
      return firstValueFrom(of(ids.filter(id => id in library).map(id => ({ _id: id, template: library[id] }) as UserTemplate)));
    };
    expect([...(await loadUsedTemplates({ user_template: 'a' }, load)).keys()]).toEqual(['a', 'b']);
    expect(asked).toEqual([['a'], ['b']]);
    await expect(loadUsedTemplates({ user_template: 'zz' }, load)).rejects.toThrow(/could not be found/);
    expect(userReferences([{ user_template: 'a' }, { user_template: { template_name: 'a' } }])).toEqual(['a']);
  });
});
