interface Recorded {
  keys: PropertyKey[];
  values: unknown[];
}

/**
 * The state of an object graph, to put back after it is written to for a moment. Restoring writes the recorded
 * properties into the same objects, so whoever holds one of them (an editor's input) sees no change. It reads plain
 * fields only: a `Map`, a `Set`, a signal or a `#private` field would not come back.
 */
export class ModelSnapshot {
  private readonly recorded = new Map<object, Recorded>();

  constructor(root: object) {
    this.keep(root);
  }

  /** Adds an object, with all it holds, as it is now. One already recorded stays as first seen. */
  keep(object: object): void {
    const pending: unknown[] = [object];
    while (pending.length > 0) {
      const next = pending.pop();
      if (typeof next !== 'object' || next === null || this.recorded.has(next)) {
        continue;
      }
      const keys = Reflect.ownKeys(next);
      const values = keys.map(key => Reflect.get(next, key) as unknown);
      this.recorded.set(next, { keys, values });
      pending.push(...values);
    }
  }

  restore(): void {
    for (const [object, { keys, values }] of this.recorded) {
      const now = Reflect.ownKeys(object);
      if (now.length !== keys.length || now.some((key, index) => key !== keys[index])) {
        // all of them again: the order of the keys is that of the saved JSON (an array's `length` cannot be deleted)
        now.forEach(key => Reflect.deleteProperty(object, key));
      }
      keys.forEach((key, index) => {
        if (!Object.hasOwn(object, key) || !Object.is(Reflect.get(object, key), values[index])) {
          Reflect.set(object, key, values[index]);
        }
      });
    }
  }
}
