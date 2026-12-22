import { NumericExpression } from './numericExpression';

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
