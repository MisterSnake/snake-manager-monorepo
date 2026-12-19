import { Action, ActionList } from './action';
import { Condition } from './condition';
import { FruitData } from './FruitData';
import { ItemOnEat, ItemOnPut, ItemRepeat, readQueueMode } from './itemBehaviour';

function loadItem(value: object): FruitData {
  const item = new FruitData();
  item.loadConfiguration(value);
  return item;
}

describe('Item behaviour', () => {
  it('saves the effects of a golden fruit (spec: Golden fruit)', () => {
    const item = loadItem({ x: 1, y: 1 });
    item.onEat = Object.assign(new ItemOnEat(), { addScore: 50, addToFruitCount: 2, growSnake: 3 });

    expect(item.getSnakeParams()).toEqual({ x: 1, y: 1, on_eat: { add_score: 50, add_to_fruit_count: 2, grow_snake: 3 } });
  });

  it('leaves out on_eat when every field is at its default (spec: All defaults)', () => {
    const item = loadItem({ x: 1, on_eat: { add_score: 5, remove_item: false } });
    item.onEat!.addScore = null;
    item.onEat!.removeItem = null;

    expect(item.getSnakeParams()).toEqual({ x: 1 });
  });

  it('saves continue_with_secuency: false (spec: Not advancing the queue)', () => {
    const onEat = Object.assign(new ItemOnEat(), { continueWithSecuency: false });
    expect(onEat.getSnakeParams()).toEqual({ continue_with_secuency: false });
  });

  it('saves an item outside the limit (spec: Item outside the limit)', () => {
    const onPut = Object.assign(new ItemOnPut(), { discountItem: false });
    expect(onPut.getSnakeParams()).toEqual({ discount_item: false });
  });

  it('repeats three times right away when eaten (spec: Repeat three times right away when eaten)', () => {
    const onEat = new ItemOnEat();
    onEat.repeat = Object.assign(new ItemRepeat(), { quantity: 3, delay: 0 });
    expect(onEat.getSnakeParams()).toEqual({ enable_repeat: { quantity: 3, delay: 0 } });
    onEat.repeat = new ItemRepeat();
    expect(onEat.getSnakeParams()).toEqual({ enable_repeat: true });
  });

  it('counts keys when eaten (spec: Counting keys)', () => {
    const action = Object.assign(new Action(), { scope: 'map', name: 'keys', value: { kind: 'add', amount: 1 } });
    const list = new ActionList();
    list.add(action);
    const onEat = Object.assign(new ItemOnEat(), { actions: list });

    expect(onEat.getSnakeParams()).toEqual({ set_conditions: [{ map_condition_name: 'keys', set_value: { add: 1 } }] });
  });

  it('saves the queue mode inside the condition (spec: Outside the queue)', () => {
    const item = loadItem({ conditions: { global_condition_name: 'open' } });
    item.queueMode = 'outside';
    expect(item.getSnakeParams()).toEqual({ conditions: { global_condition_name: 'open', use_item_list_secuency: false } });

    item.queueMode = 'waitHoldingPlace';
    expect(item.getSnakeParams()).toEqual({
      conditions: { global_condition_name: 'open', use_item_list_secuency: { wait_for_conditions: true, put_as_next_secuency_item: false } }
    });
    item.queueMode = 'skip';
    expect(item.getSnakeParams()).toEqual({ conditions: { global_condition_name: 'open' } });

    // without a condition there is nothing to hold the mode (spec: No condition)
    item.conditions = null;
    item.queueMode = 'outside';
    expect(item.getSnakeParams()).toEqual({});
  });

  it('reads every form of use_item_list_secuency', () => {
    expect([undefined, true, { wait_for_conditions: false }].map(readQueueMode)).toEqual(['skip', 'skip', 'skip']);
    expect(readQueueMode({ wait_for_conditions: true })).toBe('wait');
    expect(readQueueMode({ wait_for_conditions: true, put_as_next_secuency_item: false })).toBe('waitHoldingPlace');
    expect([false, { put_as_next_secuency_item: false }].map(readQueueMode)).toEqual(['outside', 'outside']);
    expect(readQueueMode({ put_as_next_secuency_item: true })).toBe('outsideAsNext');
    expect([{ template: 'q' }, 'x', { wait_for_conditions: 1 }].map(readQueueMode)).toEqual([null, null, null]);
  });

  it("round-trips the engine reference's item unchanged, explicit defaults included", () => {
    const value = {
      graphic: { entity: 'golden', on_eat: 'sparkle' },
      on_put: { discount_item: 2, enable_repeat: { quantity: 3, delay: 0 } },
      on_eat: { add_score: true, add_to_fruit_count: 2, grow_snake: 3, remove_item: true, enable_repeat: false,
        set_conditions: [{ map_condition_name: 'golden', set_value: { add: 1 } }] },
      conditions: { verify_range: { value: { global_condition_name: 'points' }, min: 100 }, use_item_list_secuency: { put_as_next_secuency_item: false } },
      fail: [{ retry: 5 }, { expand: true }]
    };
    const item = loadItem(value);

    expect(item.queueMode).toBe('outside');
    expect(item.conditions?.kind).toBe('verify_range');
    expect(item.getSnakeParams()).toEqual(value);
    expect(item.clone().getSnakeParams()).toEqual(value);
  });

  it('keeps template uses and unreadable values unchanged', () => {
    const value = {
      on_put: { template: 'weight' },
      on_eat: { add_score: { template: 'score' }, grow_snake: 'lots', enable_repeat: 'x', set_conditions: 3, keep: 1 },
      conditions: { template: 'door', use_item_list_secuency: false }
    };
    const item = loadItem(value);

    expect(item.onPut).toBeNull();
    expect(item.conditions).toBeNull();
    expect(item.getSnakeParams()).toEqual(value);

    const odd = loadItem({ conditions: { and: [], use_item_list_secuency: 'later' } });
    odd.conditions = Condition.load({ global_condition_name: 'a' });
    expect(odd.getSnakeParams()).toEqual({ conditions: { global_condition_name: 'a', use_item_list_secuency: 'later' } });
  });
});
