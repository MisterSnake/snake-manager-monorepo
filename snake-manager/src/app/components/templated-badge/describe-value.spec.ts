import { describeValue } from './describe-value';

describe('describeValue', () => {
  it('describes sums, products and negatives', () => {
    expect(describeValue({ multiply: [{ add: ['{{map_current_level}}', 1] }, 2] })).toBe('(map_current_level + 1) × 2');
    expect(describeValue({ minus: '{{map_current_level}}' })).toBe('-map_current_level');
  });

  it('describes the operations of engine 1.6.0', () => {
    const level = '{{map_current_level}}';
    expect(describeValue({ clamp: { value: { multiply: [level, 2] }, min: 3, max: 12 } })).toBe('map_current_level × 2, between 3 and 12');
    expect(describeValue({ map_range: { value: level, from: [1, 10], to: [18, 28] } })).toBe('map_current_level rescaled from 1–10 to 18–28');
    expect(describeValue({ lowest: [100, { multiply: [level, 30] }] })).toBe('smallest of (100, map_current_level × 30)');
    expect(describeValue({ highest: [1, level] })).toBe('largest of (1, map_current_level)');
    expect(describeValue({ round: 2.5 })).toBe('rounded (2.5)');
    expect(describeValue({ floor: 2.5 })).toBe('rounded down (2.5)');
    expect(describeValue({ ceil: 2.5 })).toBe('rounded up (2.5)');
    expect(describeValue({ abs: -2 })).toBe('|-2|');
    expect(describeValue({ mod: { value: level, divisor: 10 } })).toBe('map_current_level mod 10');
    expect(describeValue({ pow: { base: level, exponent: 2 } })).toBe('map_current_level ^ 2');
    expect(describeValue({ if: { when: '{{game_is_mobile}}', then: 28, else: 21 } })).toBe('if game_is_mobile: 28, otherwise 21');
  });

  it('puts an operation inside another in parentheses where it would read ambiguously', () => {
    expect(describeValue({ add: [1, { mod: { value: 7, divisor: 3 } }] })).toBe('1 + (7 mod 3)');
  });
});
