import { isEngineExpression, isRecord } from 'src/app/utils';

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
    if (value['minus'] !== undefined) {
      return `-${describeValue(value['minus'], true)}`;
    }
    const added = Array.isArray(value['add']);
    const terms = (added ? value['add'] : value['multiply']) as unknown[];
    const text = terms.map(term => describeValue(term, true)).join(added ? ' + ' : ' × ');
    return nested ? `(${text})` : text;
  }
  return Object.entries(value).map(([key, item]) => `${key}: ${describeValue(item)}`).join(', ');
}
