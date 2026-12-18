import { hasKeys, unknownKeys, withUnknownKeys } from './utils';

describe('unknown keys', () => {
  it('copies only the keys that are not owned', () => {
    expect(unknownKeys({ a: 1, b: 2, c: null }, ['a'])).toEqual({ b: 2, c: null });
    expect(unknownKeys(5, ['a'])).toEqual({});
    expect(unknownKeys([1, 2], [])).toEqual({});
  });

  it('does not share objects with the input or between saves', () => {
    const record = { nested: { a: 1 } };
    const extra = unknownKeys(record, []);
    record.nested.a = 2;
    const built = withUnknownKeys({ b: 1 }, extra);
    (built.nested as { a: number }).a = 3;

    expect(extra).toEqual({ nested: { a: 1 } });
  });

  it('adds them after the built keys', () => {
    expect(Object.keys(withUnknownKeys({ b: 1 }, { a: 2 }))).toEqual(['b', 'a']);
    expect(hasKeys({})).toBe(false);
  });
});
