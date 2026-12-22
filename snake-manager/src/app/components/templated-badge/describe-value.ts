import { JsonObject, asRecord, isEngineExpression, isRecord } from 'src/app/utils';

/** A value holding engine variables or calculations, in words: `map_current_level × 3`, `min: 2, max: map_x_dimension`. */
export function describeValue(value: unknown, nested = false): string {
  if (typeof value === 'string') {
    return value.replace(/\{\{\s*(\w+)\s*\}\}/g, '$1');
  }
  if (Array.isArray(value)) {
    return value.map(item => describeValue(item)).join(', ');
  }
  if (!isRecord(value)) {
    return String(value);
  }
  if (isEngineExpression(value)) {
    return describeCalculation(value, nested);
  }
  return Object.entries(value).map(([key, item]) => `${key}: ${describeValue(item)}`).join(', ');
}

/** One calculation in words; `nested` puts what would read ambiguously in parentheses. */
function describeCalculation(value: JsonObject, nested: boolean): string {
  const say = (item: unknown): string => describeValue(item, true);
  const operation = Object.keys(value)[0];
  const operand = value[operation];
  const fields = asRecord(operand);
  const group = (text: string): string => nested ? `(${text})` : text;
  switch (operation) {
    case 'minus': return `-${say(operand)}`;
    case 'add': return group((operand as unknown[]).map(say).join(' + '));
    case 'multiply': return group((operand as unknown[]).map(say).join(' × '));
    case 'lowest': return `smallest of (${(operand as unknown[]).map(item => describeValue(item)).join(', ')})`;
    case 'highest': return `largest of (${(operand as unknown[]).map(item => describeValue(item)).join(', ')})`;
    case 'clamp': return group(`${describeValue(fields['value'])}, between ${describeValue(fields['min'])} and ${describeValue(fields['max'])}`);
    case 'map_range': {
      const [from, to] = [fields['from'] as unknown[], fields['to'] as unknown[]];
      return group(`${say(fields['value'])} rescaled from ${say(from[0])}–${say(from[1])} to ${say(to[0])}–${say(to[1])}`);
    }
    case 'round': return `rounded (${describeValue(operand)})`;
    case 'floor': return `rounded down (${describeValue(operand)})`;
    case 'ceil': return `rounded up (${describeValue(operand)})`;
    case 'abs': return `|${describeValue(operand)}|`;
    case 'mod': return group(`${say(fields['value'])} mod ${say(fields['divisor'])}`);
    case 'pow': return group(`${say(fields['base'])} ^ ${say(fields['exponent'])}`);
    default: return group(`if ${describeValue(fields['when'])}: ${describeValue(fields['then'])}, otherwise ${describeValue(fields['else'])}`);
  }
}
