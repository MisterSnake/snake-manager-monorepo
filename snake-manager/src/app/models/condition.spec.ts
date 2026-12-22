import { CONDITION_KINDS, Condition } from './condition';
import { NumericExpression } from './numericExpression';

describe('Condition', () => {
  const keyAndNotHurt = {
    and: [{ verify_range: { value: { map_condition_name: 'keys' }, min: 3 } }, { is_not_true: { life_condition_name: 'hurt' } }]
  };

  it('builds "all of: map keys at least 3; is not true: life hurt" (spec: Key and not hurt)', () => {
    const range = Condition.of('verify_range');
    Object.assign(range.numbers[0], { scope: 'map', name: 'keys' });
    range.min = NumericExpression.number(3);
    const notHurt = Condition.of('is_not_true');
    Object.assign(notHurt.children[0], { scope: 'life', name: 'hurt' });
    const root = Condition.of('and');
    root.add(range);
    root.add(notHurt);

    expect(root.invalid).toBe(false);
    expect(root.getSnakeParams()).toEqual(keyAndNotHurt);
  });

  it('keeps the children when an and node becomes or (spec: Turning all-of into any-of)', () => {
    const root = Condition.load(keyAndNotHurt);
    const [first, second] = root.children;

    root.setKind('or');

    expect(root.children).toEqual([first, second]);
    expect(root.getSnakeParams()).toEqual({ or: keyAndNotHurt.and });
    root.setKind('is_not_true');
    expect(root.children).toEqual([first]);
    root.setKind('secuency');
    expect(root.getSnakeParams()).toEqual({ secuency: [keyAndNotHurt.and[0]] });
  });

  it('compares a sum of two variables (spec: Sum of two variables)', () => {
    const range = Condition.of('verify_range');
    const sum = range.numbers[0];
    sum.setKind('add');
    Object.assign(sum.terms[0], { kind: 'variable', scope: 'map', name: 'red' });
    Object.assign(sum.terms[1], { kind: 'variable', scope: 'map', name: 'blue' });
    range.min = NumericExpression.number(5);

    expect(range.getSnakeParams()).toEqual({ verify_range: { value: { add: [{ map_condition_name: 'red' }, { map_condition_name: 'blue' }] }, min: 5 } });
    expect(range.describe()).toBe('map red + map blue ≥ 5');
  });

  it('marks a range without bounds as invalid (spec: Range without bounds)', () => {
    const range = Condition.load({ verify_range: { value: 2, min: 1 } });
    expect(range.invalid).toBe(false);
    range.min = null;
    expect(range.invalid).toBe(true);
    const root = Condition.of('and');
    root.add(range);
    expect(root.invalid).toBe(true);
  });

  it('reads like plain words (spec: Collapsed condition)', () => {
    expect(Condition.load(keyAndNotHurt).describe()).toBe('map keys ≥ 3 and not life hurt');
    expect(Condition.load({ or: [true, { and: [{ global_condition_name: 'a' }, { global_condition_name: 'b' }] }] }).describe())
      .toBe('always or (game a and game b)');
    expect(Condition.load({ compare_equal: [{ minus: { add: [1, 2] } }, { multiply: [3, { global_condition_name: 'x' }] }] }).describe())
      .toBe('-(1 + 2) = 3 × game x');
    expect(Condition.load({ verify_range: { value: [{ life_condition_name: 'a' }, 4], min: 1, max: 9 } }).describe())
      .toBe('each of life a, 4 between 1 and 9');
    expect(Condition.load({ secuency: [{ map_condition_name: 'a' }, { map_condition_name: 'b' }] }).describe()).toBe('in order: map a, then map b');
  });

  it('keeps unknown keys and shows an unreadable node raw (spec: Unreadable node)', () => {
    const value = {
      and: [
        { xor: [true, false] },
        { verify_range: { value: [1], max: 3, step: 1 }, note: 'n' },
        { template: 'has key' },
        { global_condition_name: 'a', map_condition_name: 'b' },
        { verify_range: { value: 1, min: 'x' } }
      ],
      use_item_list_secuency: false
    };
    const root = Condition.load(value);

    expect(root.children.map(child => child.kind)).toEqual(['raw', 'verify_range', 'raw', 'raw', 'raw']);
    expect(root.children[2].describe()).toBe('template "has key"');
    expect(root.getSnakeParams()).toEqual(value);
    expect(root.clone().getSnakeParams()).toEqual(value);
  });

  it('offers "Not" for the negation', () => {
    expect(CONDITION_KINDS.find(k => k.kind === 'is_not_true')?.label).toBe('Not');
  });

  it("round-trips the conditions of the engine reference's examples", () => {
    const examples = [
      { verify_range: { value: { global_condition_name: 'points' }, min: 100 } },
      { verify_range: { value: { map_condition_name: 'meals' }, min: 1 }, use_item_list_secuency: false },
      { ...keyAndNotHurt, use_item_list_secuency: false },
      { compare_equal: [{ minus: 2 }, { add: [{ map_condition_name: 'a' }, -4] }] },
      true,
      false
    ];
    for (const example of examples) {
      expect(Condition.load(example).getSnakeParams()).toEqual(example);
    }
  });

  it('numeric kinds keep their terms where they can', () => {
    const number = NumericExpression.load({ multiply: [2, 3] });
    number.setKind('add');
    expect(number.getSnakeParams()).toEqual({ add: [2, 3] });
    number.setKind('minus');
    expect(number.getSnakeParams()).toEqual({ minus: 2 });
    number.setKind('variable');
    expect(number.invalid).toBe(true);
  });

  describe('engine variables', () => {
    it('saves a range on the score, and reads it in words (spec: Item at a score)', () => {
      const condition = Condition.of('verify_range');
      condition.numbers = [NumericExpression.engine('current_player_score')];
      condition.min = NumericExpression.number(100);

      expect(condition.invalid).toBe(false);
      expect(condition.getSnakeParams()).toEqual({ verify_range: { value: '{{current_player_score}}', min: 100 } });
      expect(condition.describe()).toBe('Score ≥ 100');
    });

    it('saves "on mobile" as the variable (spec: Only on mobile)', () => {
      expect(Condition.of('mobile').getSnakeParams()).toBe('{{game_is_mobile}}');
      const loaded = Condition.load({ is_not_true: '{{ game_is_mobile }}' });
      expect(loaded.describe()).toBe('not on mobile');
      expect(loaded.getSnakeParams()).toEqual({ is_not_true: '{{ game_is_mobile }}' });
    });

    it('saves a calculated limit of a range (spec: Half of the fruits left)', () => {
      const saved = { verify_range: { value: '{{current_remaining_fruits}}', max: { multiply: ['{{map_required_fruits}}', 0.5] } } };
      const loaded = Condition.load(saved);

      expect(loaded.kind).toBe('verify_range');
      expect(loaded.describe()).toBe('Remaining fruits ≤ Fruits required × 0.5');
      expect(loaded.getSnakeParams()).toEqual(saved);
      expect(loaded.clone().getSnakeParams()).toEqual(saved);
    });
  });
});
