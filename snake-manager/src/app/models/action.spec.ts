import { Action, ActionList, MapEvent, RawAction } from './action';

describe('Actions (set_conditions)', () => {
  it('saves an action that subtracts 5 from a game variable, once (spec: Subtract once)', () => {
    const action = new Action();
    action.scope = 'global';
    action.name = 'points';
    action.value = { kind: 'subtract_from_value', amount: 5 };
    action.repeat = false;

    expect(action.getSnakeParams()).toEqual({ global_condition_name: 'points', set_value: { subtract_from_value: 5 }, repeat: false });
  });

  it('leaves repeat out when it is the default (spec: Default repeat)', () => {
    const action = new Action();
    action.scope = 'map';
    action.name = 'door';
    action.value = { kind: 'set', value: false };

    expect(action.getSnakeParams()).toEqual({ map_condition_name: 'door', set_value: false });
  });

  it('reads every form of the engine reference and saves it unchanged', () => {
    const values = [
      { global_condition_name: 'points', set_value: { add: 10 } },
      { map_condition_name: 'key', set_value: true, repeat: false },
      { life_condition_name: 'hits', set_value: 0, repeat: 3 },
      { global_condition_name: 'x', set_value: { multiply: 2, note: 'a' }, why: 1 }
    ];
    const list = ActionList.from(values);

    expect(list.actions.every(action => action instanceof Action)).toBe(true);
    expect((list.actions[0] as Action).valueType).toBe('number');
    expect((list.actions[1] as Action).valueType).toBe('boolean');
    expect(list.getSnakeParams()).toEqual(values);
  });

  it('keeps the previous name of an operation until its value is edited (spec: Actions saved with the previous names)', () => {
    const action = Action.load({ map_condition_name: 'keys', set_value: { add: 5 } })!;
    action.name = 'doors';
    action.value = { kind: 'add_to_value', amount: 5 };
    expect(action.clone().getSnakeParams()).toEqual({ map_condition_name: 'doors', set_value: { add: 5 } });

    action.value = { kind: 'add_to_value', amount: 6 };
    expect(action.getSnakeParams()).toEqual({ map_condition_name: 'doors', set_value: { add_to_value: 6 } });
  });

  it('reads the current names, variables and calculations', () => {
    const values = [
      { global_condition_name: 'a', set_value: { multiply_value_by: 2 } },
      { global_condition_name: 'a', set_value: { add: ['{{map_current_level}}', 1] } },
      { global_condition_name: 'a', set_value: { add_to_value: '{{map_current_level}}' } },
      { global_condition_name: 'a', set_value: '{{map_current_level}}' }
    ];
    const list = ActionList.from(values);

    expect(list.actions.map(action => action.kind)).toEqual(['action', 'action', 'action', 'action']);
    expect((list.actions[1] as Action).describe()).toBe('global a = Map level + 1');
    expect((list.actions[2] as Action).describe()).toBe('global a add Map level');
    expect(list.getSnakeParams()).toEqual(values);
    expect(list.clone().getSnakeParams()).toEqual(values);
  });

  it('keeps a variable in a previous operation name raw: the game does not read it there', () => {
    const values = [{ global_condition_name: 'a', set_value: { subtract: '{{map_current_level}}' } }];
    const list = ActionList.from(values);

    expect(list.actions[0].kind).toBe('raw');
    expect(list.getSnakeParams()).toEqual(values);
  });

  it('keeps unreadable actions and template uses raw', () => {
    const values = [
      { template: 'open door' },
      { global_condition_name: 'a', set_value: { template: 'amount' } },
      { global_condition_name: 'a' },
      { global_condition_name: 'a', map_condition_name: 'b', set_value: 1 },
      { global_condition_name: 'a', set_value: { add: 1, subtract: 1 } },
      'x'
    ];
    const list = ActionList.from(values);

    expect(list.actions.every(action => action instanceof RawAction)).toBe(true);
    expect(list.getSnakeParams()).toEqual(values);
  });

  it('does not save an action without a name or a value, and accepts one action or a list', () => {
    const list = ActionList.from({ global_condition_name: 'a', set_value: 1 });
    expect(list.getSnakeParams()).toEqual({ global_condition_name: 'a', set_value: 1 });

    const unnamed = new Action();
    unnamed.value = { kind: 'set', value: true };
    list.add(unnamed);
    list.add(new Action());
    expect(list.getSnakeParams()).toEqual({ global_condition_name: 'a', set_value: 1 });

    unnamed.name = 'b';
    expect(list.getSnakeParams()).toEqual([{ global_condition_name: 'a', set_value: 1 }, { global_condition_name: 'b', set_value: true }]);
  });

  it('keeps a map event with its other keys, and leaves out an empty one (spec: Empty event)', () => {
    const event = new MapEvent();
    event.loadConfiguration({ set_conditions: [{ map_condition_name: 'door', set_value: false }], message: 'go' });
    expect(event.getSnakeParams()).toEqual({ set_conditions: [{ map_condition_name: 'door', set_value: false }], message: 'go' });

    event.actions!.remove(event.actions!.actions[0]);
    expect(event.getSnakeParams()).toEqual({ message: 'go' });

    event.extra = {};
    expect(event.getSnakeParams()).toBeNull();

    const templated = new MapEvent();
    templated.loadConfiguration({ set_conditions: { template: 'reset' } });
    expect(templated.actions).toBeNull();
    expect(templated.getSnakeParams()).toEqual({ set_conditions: { template: 'reset' } });
  });
});
