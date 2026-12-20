import { withoutSectionIds } from '../../testing/section-ids';
import { asRecord } from '../utils';
import { FruitData } from './FruitData';
import { GlobalAdventure } from './globalAdventure';
import { GlobalMap } from './globalMap';
import { FailStrategyList } from './failStrategy';
import { TemplateLibrary } from './templateLibrary';
import { editableUse } from './templateUse';

function load(configuration: object): GlobalAdventure {
  const adventure = new GlobalAdventure();
  adventure.loadConfiguration(configuration);
  return adventure;
}

const ids = (configuration: object) => {
  const maps = asRecord(configuration)['custom_maps'] as { name: string; _editor: { id: string } }[];
  return maps.map(map => [map.name, map._editor.id]);
};

describe('Section ids (spec: template-references)', () => {
  it('keeps each map id when the maps are reordered (Reordering keeps ids)', () => {
    const adventure = load({ custom_maps: [{ name: 'a' }, { name: 'b', _editor: { id: 'kept', other: 1 } }] });
    const before = ids(adventure.getSnakeParams());
    adventure.mapList!.reverse();
    adventure.mapList![0].mapName = 'renamed';

    const saved = adventure.getSnakeParams();
    expect(ids(saved)).toEqual([['renamed', 'kept'], before[0]]);
    expect(asRecord(saved)['custom_maps']).toMatchObject([{ _editor: { id: 'kept', other: 1 } }, {}]);
  });

  it('gives every map and the global section an id (Adventure saved before this change)', () => {
    const adventure = load({ general_configurations: { general: { lives: 3 } }, custom_maps: [{ name: 'a' }] });
    adventure.mapList!.push(new GlobalMap(2));
    const saved = asRecord(adventure.getSnakeParams());

    const global = asRecord(asRecord(saved['general_configurations'])['_editor'])['id'];
    expect(global).toBeTruthy();
    const mapIds = ids(saved).map(([, id]) => id);
    expect(mapIds.every(id => !!id)).toBe(true);
    expect(new Set([global, ...mapIds]).size).toBe(3);
    // saving what was saved changes nothing
    expect(load(saved).getSnakeParams()).toEqual(saved);
  });
});

describe.each(['user', 'public'] as const)('%s template references (spec: template-references)', source => {
  const form = `${source}_template` as const;
  const use = { [form]: 'u1' };
  const withParameters = { [form]: { template_name: 'u1', score: 5 } };

  it('round-trips a reference in every place a local use is accepted', () => {
    const configuration = {
      general_configurations: { general: { default_strategy_item_fail: use, on_start: use, on_die: { set_conditions: use } } },
      custom_maps: [{
        name: 'a',
        general: {
          [form]: 'u1',
          default_strategy_item_fail: [{ retry: 1 }, withParameters],
          on_finish: use,
          walls: Array.from({ length: 20 }, () => Array<number>(20).fill(0)),
          fruit_list: [
            { [form]: 'u1', x: 4 },
            { ...withParameters, t_repeat: 3 },
            { t_complement: [use, { template: 'local' }] },
            { x: { template: 'zone' }, y: use, fail: use }
          ]
        }
      }]
    };
    expect(withoutSectionIds(load(configuration).getSnakeParams())).toEqual(configuration);
  });

  it('reads item templates and profiles as editable uses', () => {
    const item = new FruitData();
    item.loadConfiguration({ ...withParameters, x: 1 });
    expect(item.bases.map(base => [base.source, base.name, base.parameters])).toEqual([[source, 'u1', { score: 5 }]]);
    expect(item.getSnakeParams()).toEqual({ ...withParameters, x: 1 });

    const map = load({ custom_maps: [{ general: { [form]: 'u2' } }] }).mapList![0];
    expect(map.parametersGeneral!.profile?.name).toBe('u2');
    expect(editableUse(use)?.source).toBe(source);
  });

  it('keeps references in strategy rows, whole lists and local template bodies', () => {
    for (const value of [use, [{ retry: 1 }, use]]) {
      expect(FailStrategyList.from(value).getSnakeParams()).toEqual(value);
    }
    const definitions = [{ template_name: 'g', _editor: { kind: 'fruit_item' }, template_value: { fail: use } }];
    expect(TemplateLibrary.from(definitions).getSnakeParams()).toEqual(definitions);
  });
});

describe('Local template names (spec: template-references)', () => {
  it('refuses reserved local names', () => {
    const library = TemplateLibrary.from([
      { template_name: '__ut_gold', template_value: {} },
      { template_name: '__pt_gold', template_value: {} },
      { template_name: 'gold', template_value: {} }
    ]);
    expect(library.invalid().size).toBe(2);
    expect(library.getSnakeParams()).toEqual([{ template_name: 'gold', template_value: {} }]);
  });
});
