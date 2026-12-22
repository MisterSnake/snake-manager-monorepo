import { KnownValues, evaluateKnown } from './evaluateKnown';

describe('evaluateKnown', () => {
  const known: KnownValues = { level: 3, width: 25, height: 15 };
  const level = '{{map_current_level}}';
  const width = '{{map_x_dimension}}';

  it('evaluates numbers, the level and the board size', () => {
    expect(evaluateKnown(4, known)).toBe(4);
    expect(evaluateKnown(level, known)).toBe(3);
    expect(evaluateKnown({ add: [width, -1] }, known)).toBe(24);
    expect(evaluateKnown({ minus: { multiply: [level, 2] } }, known)).toBe(-6);
  });

  it('needs nothing else', () => {
    expect(evaluateKnown('{{map_required_fruits}}', known)).toBeNull();
    expect(evaluateKnown({ add: [level, '{{current_player_score}}'] }, known)).toBeNull();
    expect(evaluateKnown({ global_condition_name: 'keys' }, known)).toBeNull();
    expect(evaluateKnown(level, { ...known, level: null })).toBeNull();
  });

  // the results of the engine's acceptance scenarios that need only the level and the board size
  const scenarios: [string, unknown, number | null][] = [
    ['lowest', { lowest: [100, { multiply: [level, 30] }] }, 90],
    ['highest', { highest: [1, level, 2] }, 3],
    ['clamp', { clamp: { value: { multiply: [level, 2] }, min: 8, max: 12 } }, 8],
    ['clamp above', { clamp: { value: { multiply: [level, 10] }, min: 3, max: 12 } }, 12],
    ['clamp with the limits swapped', { clamp: { value: 20, min: 12, max: 3 } }, 12],
    ['map_range', { map_range: { value: level, from: [1, 10], to: [18, 28] } }, 20],
    ['map_range held at its end', { map_range: { value: 40, from: [1, 10], to: [18, 28] } }, 28],
    ['map_range with an empty origin', { map_range: { value: 5, from: [4, 4], to: [18, 28] } }, 18],
    ['round halves up', { round: 2.5 }, 3],
    ['round a negative half', { round: -2.5 }, -2],
    ['floor', { floor: { multiply: [width, 0.5] } }, 12],
    ['floor of a negative', { floor: -0.5 }, -1],
    ['ceil', { ceil: { multiply: [width, 0.5] } }, 13],
    ['abs', { abs: { add: [level, -10] } }, 7],
    ['mod', { mod: { value: { add: [level, 18] }, divisor: 10 } }, 1],
    ['mod with the sign of the divisor', { mod: { value: -1, divisor: 10 } }, 9],
    ['mod by a negative', { mod: { value: 1, divisor: -10 } }, -9],
    ['mod by 0', { mod: { value: 4, divisor: 0 } }, null],
    ['pow', { pow: { base: level, exponent: 2 } }, 9],
    ['pow that is not a number', { pow: { base: -1, exponent: 0.5 } }, null],
    ['if is only known in the game', { if: { when: '{{game_is_mobile}}', then: 2, else: 5 } }, null],
    ['an operation of the new kind with an unknown term', { floor: '{{map_required_fruits}}' }, null],
    ['a malformed operation', { clamp: { value: 1, min: 0 } }, null]
  ];

  for (const [name, value, expected] of scenarios) {
    it(`gives the engine's result: ${name}`, () => {
      expect(evaluateKnown(value, known)).toBe(expected);
    });
  }
});
