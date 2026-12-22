import { NumericExpression, OPERATION_SLOTS } from './numericExpression';

describe('NumericExpression with engine variables', () => {
  it('describes a nested calculation in words (spec: Nested calculation)', () => {
    const value = { multiply: [{ add: ['{{map_current_level}}', 1] }, 2] };
    const expression = NumericExpression.load(value);

    expect(expression.describe()).toBe('(Map level + 1) × 2');
    expect(expression.getSnakeParams()).toEqual(value);
  });

  it('keeps a variable as written, known or not (spec: Unknown variable)', () => {
    const expression = NumericExpression.load({ add: ['{{ map_future_value }}', '{{ map_current_level }}'] });

    expect(expression.describe()).toBe('{{map_future_value}} + Map level');
    expect(expression.getSnakeParams()).toEqual({ add: ['{{ map_future_value }}', '{{ map_current_level }}'] });
    expect(expression.invalid).toBe(false);
  });

  it('makes a number the first term of a calculation (spec: From a number)', () => {
    const expression = NumericExpression.number(5);
    expression.setKind('add');
    expect(expression.getSnakeParams()).toEqual({ add: [5, 0] });
    expression.setKind('multiply');
    expect(expression.getSnakeParams()).toEqual({ multiply: [5, 0] });
  });

  it('is incomplete while a variable is not chosen', () => {
    const expression = NumericExpression.number(5);
    expression.setKind('engine');
    expect(expression.invalid).toBe(true);
    expression.name = 'map_x_dimension';
    expect(expression.getSnakeParams()).toBe('{{map_x_dimension}}');
  });
});

describe('NumericExpression with the operations of engine 1.6.0', () => {
  const level = '{{map_current_level}}';
  /** One of each, in the engine's form (spec: Calculations). */
  const samples: Record<string, { value: unknown; summary: string }> = {
    lowest: { value: { lowest: [100, { multiply: [level, 30] }] }, summary: 'smallest of (100, Map level × 30)' },
    highest: { value: { highest: [1, level] }, summary: 'largest of (1, Map level)' },
    clamp: { value: { clamp: { value: { multiply: [level, 2] }, min: 3, max: 12 } }, summary: 'Map level × 2, between 3 and 12' },
    map_range: { value: { map_range: { value: level, from: [1, 10], to: [18, 28] } }, summary: 'Map level rescaled from 1–10 to 18–28' },
    round: { value: { round: { multiply: ['{{map_x_dimension}}', 0.5] } }, summary: 'rounded (Board width × 0.5)' },
    floor: { value: { floor: { multiply: ['{{map_x_dimension}}', 0.5] } }, summary: 'rounded down (Board width × 0.5)' },
    ceil: { value: { ceil: 2.1 }, summary: 'rounded up (2.1)' },
    abs: { value: { abs: { add: [level, -5] } }, summary: '|Map level + -5|' },
    mod: { value: { mod: { value: { add: [level, 18] }, divisor: 10 } }, summary: '(Map level + 18) mod 10' },
    pow: { value: { pow: { base: level, exponent: 2 } }, summary: 'Map level ^ 2' },
    if: { value: { if: { when: '{{game_is_mobile}}', then: 28, else: 21 } }, summary: 'If on mobile: 28, otherwise 21' }
  };

  for (const [kind, { value, summary }] of Object.entries(samples)) {
    it(`reads, saves and describes ${kind} (spec: Summary of a calculation)`, () => {
      const expression = NumericExpression.load(value);

      expect(expression.kind).toBe(kind);
      expect(expression.invalid).toBe(false);
      expect(expression.getSnakeParams()).toEqual(value);
      expect(expression.describe()).toBe(summary);
      expect(expression.clone().getSnakeParams()).toEqual(value);
    });
  }

  it('keeps keys it does not model', () => {
    const value = { clamp: { value: 1, min: 0, max: 5, note: 'x' }, comment: 'y' };

    expect(NumericExpression.load(value).getSnakeParams()).toEqual(value);
  });

  it('keeps a malformed operation raw and saves it unchanged', () => {
    for (const value of [
      { clamp: { value: 1, min: 0 } }, { clamp: [1, 2, 3] }, { map_range: { value: 1, from: [1], to: [1, 2] } },
      { lowest: [3] }, { round: [1, 2] }, { mod: { value: 1 } }, { pow: 2 }, { if: { when: true, then: 1 } },
      { clamp: { value: 1, min: 0, max: 2 }, abs: 3 }
    ]) {
      const expression = NumericExpression.load(value);

      expect(expression.kind).toBe('raw');
      expect(expression.getSnakeParams()).toEqual(value);
    }
  });

  it('keeps an "If" whose condition the game does not accept raw (spec: Loaded condition the game does not accept)', () => {
    for (const when of [
      { global_condition_name: 'door' }, { in_order: true }, { secuency: [true] }, { is_not_true: { map_condition_name: 'x' } },
      { verify_range: { value: { global_condition_name: 'keys' }, min: 3 } }, { verify_range: { value: '{{current_player_score}}', min: 3 } },
      { template: 'only-mobile' }
    ]) {
      const value = { if: { when, then: 1, else: 2 } };
      const expression = NumericExpression.load(value);

      expect(expression.kind).toBe('raw');
      expect(expression.getSnakeParams()).toEqual(value);
    }
  });

  it('reads an "If" with an allowed condition (spec: Speed by device)', () => {
    const when = { and: [{ is_not_true: '{{game_is_mobile}}' }, { verify_range: { value: '{{map_current_level}}', min: 2, max: { add: [1, 3] } } }] };
    const expression = NumericExpression.load({ if: { when, then: 28, else: 21 } });

    expect(expression.kind).toBe('if');
    expect(expression.when?.describe()).toBe('not on mobile and Map level between 2 and 1 + 3');
    expect(expression.getSnakeParams()).toEqual({ if: { when, then: 28, else: 21 } });
  });

  it('keeps the first term as the new value when the kind changes (spec: From a sum to a rounding)', () => {
    const expression = NumericExpression.load({ add: ['{{map_x_dimension}}', 1] });

    expression.setKind('floor');

    expect(expression.getSnakeParams()).toEqual({ floor: '{{map_x_dimension}}' });
  });

  it('starts every operation from a number with its neutral slots', () => {
    const expected: Record<string, unknown> = {
      lowest: { lowest: [5, 0] }, highest: { highest: [5, 0] }, minus: { minus: 5 }, abs: { abs: 5 }, round: { round: 5 },
      clamp: { clamp: { value: 5, min: 0, max: 10 } }, map_range: { map_range: { value: 5, from: [0, 10], to: [0, 10] } },
      mod: { mod: { value: 5, divisor: 1 } }, pow: { pow: { base: 5, exponent: 2 } }, if: { if: { when: '{{game_is_mobile}}', then: 5, else: 0 } }
    };
    for (const [kind, saved] of Object.entries(expected)) {
      const expression = NumericExpression.number(5);
      expression.setKind(kind as keyof typeof OPERATION_SLOTS);

      expect(expression.invalid).toBe(false);
      expect(expression.getSnakeParams()).toEqual(saved);
    }
  });

  it('is incomplete with one value in a "Smallest of" (spec: Smallest of one value)', () => {
    const expression = NumericExpression.load({ lowest: [1, 2] });
    expression.terms = [expression.terms[0]];

    expect(expression.invalid).toBe(true);
  });

  it('is incomplete when a term is, or the condition of an "If" is', () => {
    const clamp = NumericExpression.load({ clamp: { value: 1, min: 0, max: 5 } });
    clamp.terms[1].setKind('engine');
    expect(clamp.invalid).toBe(true);

    const conditional = NumericExpression.load({ if: { when: true, then: 1, else: 2 } });
    conditional.when!.setKind('verify_range', true);
    expect(conditional.invalid).toBe(true);
  });

  it('puts no author variable in a new condition of an "If"', () => {
    const conditional = NumericExpression.number(1);
    conditional.setKind('if');
    conditional.when!.setKind('is_not_true', true);
    expect(conditional.when!.children[0].kind).toBe('always');
    conditional.when!.setKind('verify_range', true);

    expect(conditional.when!.numbers.map(number => number.kind)).toEqual(['number']);
    expect(conditional.when!.acceptedByIf).toBe(true);
  });
});
