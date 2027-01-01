import { GlobalAdventure } from '../models/globalAdventure';
import { ModelSnapshot } from './model-snapshot';

describe('ModelSnapshot', () => {
  it('puts back changed, added and removed properties, in the same order', () => {
    const model: Record<string, unknown> = { a: 1, b: { c: 2 }, d: 3 };
    const { b } = model;
    const snapshot = new ModelSnapshot(model);

    model['a'] = 5;
    (b as Record<string, unknown>)['c'] = 6;
    delete model['b'];
    model['e'] = 7;
    snapshot.restore();

    expect(JSON.stringify(model)).toBe('{"a":1,"b":{"c":2},"d":3}');
    expect(model['b']).toBe(b);
  });

  it('puts back edited and replaced arrays, as the same objects', () => {
    const [first, second] = [{ n: 1 }, { n: 2 }];
    const list = [first, second];
    const model = { list, grid: [[0, 0], [0, 0]] };
    const row = model.grid[1];
    const snapshot = new ModelSnapshot(model);

    list.push({ n: 3 });
    list.splice(0, 1);
    list.reverse();
    second.n = 9;
    row[0] = 1;
    model.grid.length = 0;
    model.list = [];
    snapshot.restore();

    expect(model).toEqual({ list: [{ n: 1 }, { n: 2 }], grid: [[0, 0], [0, 0]] });
    expect(model.list).toBe(list);
    expect(list[0]).toBe(first);
    expect(model.grid[1]).toBe(row);
  });

  it('puts back private fields behind accessors, and an undefined property', () => {
    class Model {
      private _value = 1;
      other: number | undefined = undefined;
      get value() { return this._value; }
      set value(value: number) { this._value = value * 2; }
    }
    const model = new Model();
    const snapshot = new ModelSnapshot(model);
    model.value = 4;
    model.other = 1;
    snapshot.restore();

    expect(model.value).toBe(1);
    expect(Object.keys(model)).toEqual(['_value', 'other']);
    expect(model.other).toBeUndefined();
  });

  it('visits a cycle once', () => {
    interface Node { name: string; next: Node | null }
    const a: Node = { name: 'a', next: null };
    const b: Node = { name: 'b', next: a };
    a.next = b;
    const snapshot = new ModelSnapshot(a);
    a.next = null;
    b.name = 'c';
    snapshot.restore();

    expect(a.next).toBe(b);
    expect(b.name).toBe('b');
  });

  it('keeps an object that is not in the model, as first seen', () => {
    const own = { value: 1, inner: { value: 1 } };
    const snapshot = new ModelSnapshot({});
    snapshot.keep(own);
    own.value = 2;
    own.inner.value = 2;
    snapshot.keep(own);
    snapshot.restore();

    expect(own).toEqual({ value: 1, inner: { value: 1 } });
  });

  it('finds only plain fields in a full adventure: anything else would not be put back', () => {
    const adventure = new GlobalAdventure();
    const section = {
      game_speed: { add: [1, 2] }, fruit_required: { min: 1, max: { add: [1, 2] } }, simultaneous_fruits: 2, limit_item_quantity: { max: 3, use_weight: true },
      base_color: { red: 1, green: 2, blue: 3 }, color_variation: 5,
      default_strategy_item_fail: [{ ignore: {} }, { template: 'strategy' }],
      on_start: { set_conditions: [{ global_condition_name: 'door', set_value: true }] },
      on_die: { reset_item_list: true },
      appearance: {
        graphic_defaults: { snake: { head: { template: 'Dragon' } }, walls: { entity: { default_graphic: {} }, on_player_crash: { default_graphic: { duration: 30, colors: [{ red: 1, green: 2, blue: 3 }] } }, regions: [{ x: 0, entity: { template: 'Ice' } }] } },
        graphic_styles: { walls: { color: { red: 1, green: 2, blue: 3 } } }
      },
      define_templates: [{ template_name: 'Ice', _editor: { kind: 'graphic_wall' }, template_value: { shape: 'x' }, inner_templates: [{ template_name: 'in', template_value: 1 }] }],
      enemy_details: { quantities: { normal: 1, erratic: { min: 1, max: 2 } }, enemy_definitions: { normal: [{ x: 1, y: 1, direction: 'up' }], erratic: [{ x: 2, y: 1 }] } }
    };
    adventure.loadConfiguration({
      general_configurations: { general: { ...section, lives: 3, difficulty: 2, dimensions: { size_x: 20, size_y: 20 } }, desktop: section, mobile: section },
      custom_maps: [{
        name: 'a',
        general: {
          ...section, template: 'night', walls: Array.from({ length: 5 }, () => [0, 0, 0, 0, 1]), snake: { size: 3, head: { x: 1, y: 3 }, tail: [{ x: 3 }] },
          fruit_list: [{ x: 1, y: 1, conditions: { is_true: 'door' }, on_eat: { add_score: 1 }, graphic: { template: 'Ice' }, repeat: 2 }, { template: 'item' }]
        },
        desktop: section, mobile: section
      }]
    });

    const seen = new Set<object>();
    const unexpected: string[] = [];
    const walk = (value: unknown, path: string) => {
      if (typeof value === 'function') {
        unexpected.push(path);
      }
      if (typeof value !== 'object' || value === null || seen.has(value)) {
        return;
      }
      seen.add(value);
      // their content is not in properties
      if (/^\[object (?!Object|Array)/.test(Object.prototype.toString.call(value)) || /(^|[\s;{])#\w/.test(String(value.constructor))) {
        unexpected.push(path);
      }
      for (const key of Reflect.ownKeys(value)) {
        const descriptor = Reflect.getOwnPropertyDescriptor(value, key)!;
        if (descriptor.get !== undefined || (descriptor.writable !== true)) {
          unexpected.push(`${path}.${String(key)}`);
        }
        walk(descriptor.value, `${path}.${String(key)}`);
      }
    };
    walk(adventure, 'adventure');

    expect(unexpected).toEqual([]);
    expect(seen.size).toBeGreaterThan(200);
  });
});
