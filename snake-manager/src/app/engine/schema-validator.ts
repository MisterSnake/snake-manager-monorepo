import { JsonObject, asRecord, isRecord } from '../utils';

/** One problem found by the validator: where (a JSON pointer inside the validated value) and what. */
export interface SchemaProblem {
  path: string;
  message: string;
}

export interface ValidationOptions {
  /**
   * A template body: properties are all optional, and a value holding a template key (a use, a parameter, a
   * complement) is accepted as is, since overrides and parameters complete it.
   */
  partial?: boolean;
}

const TEMPLATE_KEYS = ['template', 'user_template', 'public_template', 'inner_template', 'base_template', 't_complement', 't_random_order', 'template_parameter'];
const UNKNOWN_KEY = 'is not a key the game knows';
const TYPE_WORDS: Readonly<Record<string, string>> = {
  integer: 'a whole number', number: 'a number', boolean: 'true or false', string: 'text', object: 'an object', array: 'a list'
};

/**
 * Validates values against the engine's configuration schema (snake-engine.schema.json). It interprets the keywords
 * that schema uses (`$ref` to `#/$defs/...`, `type`, `enum`, `const`, `minimum`, `maximum`, `exclusiveMinimum`,
 * `minLength`, `minItems`, `maxItems`, `minProperties`, `maxProperties`, `required`, `properties`,
 * `additionalProperties: false`, `items`, `pattern`, `not`, `allOf`, `anyOf`, `oneOf`, `if`/`then`, boolean schemas)
 * instead of compiling code, because the site's CSP does not allow `eval`. Other keywords are ignored.
 */
export class SchemaValidator {
  private readonly defs: JsonObject;
  /** The problems that say the value has another form than the schema's, not a wrong detail. */
  private readonly otherForm = new WeakSet<SchemaProblem>();

  constructor(readonly schema: unknown) {
    this.defs = isRecord(schema) && isRecord(schema['$defs']) ? schema['$defs'] : {};
  }

  /** The names of the schema's node types (`$defs`). */
  get definitions(): string[] {
    return Object.keys(this.defs);
  }

  hasDefinition(name: string): boolean {
    return this.defs[name] !== undefined;
  }

  /** Problems of `value` against `$defs[definition]`; empty when it is valid (or the definition does not exist). */
  validate(definition: string, value: unknown, options: ValidationOptions = {}): SchemaProblem[] {
    const schema = this.defs[definition];
    return schema === undefined ? [] : this.check(schema, value, '', options.partial === true);
  }

  private check(schema: unknown, value: unknown, path: string, partial: boolean): SchemaProblem[] {
    if (schema === true || schema === undefined) {
      return [];
    }
    if (schema === false) {
      return [{ path, message: 'is not allowed' }];
    }
    if (!isRecord(schema)) {
      return [];
    }
    if (partial && isRecord(value) && TEMPLATE_KEYS.some(key => key in value)) {
      return [];
    }
    if (typeof schema['$ref'] === 'string') {
      const problems = this.check(this.resolveRef(schema['$ref']), value, path, partial);
      if (problems.length > 0) {
        return problems;
      }
    }
    const typeProblem = this.checkType(schema['type'], value, path);
    if (typeProblem !== null) {
      return [typeProblem];
    }
    // the operand of `not` is checked in full: a partial check ignores `required`, which would make it match anything
    if (schema['not'] !== undefined && this.check(schema['not'], value, path, false).length === 0) {
      return [this.markOtherForm({ path, message: 'is not one of the allowed forms' })];
    }
    const problems: SchemaProblem[] = [
      ...this.checkValue(schema, value, path),
      ...this.checkObject(schema, value, path, partial),
      ...this.checkArray(schema, value, path, partial)
    ];
    for (const part of asList(schema['allOf'])) {
      problems.push(...this.check(part, value, path, partial));
    }
    if (schema['if'] !== undefined && this.check(schema['if'], value, path, partial).length === 0) {
      problems.push(...this.check(schema['then'], value, path, partial));
    }
    if (Array.isArray(schema['anyOf'])) {
      problems.push(...this.checkAlternatives(schema['anyOf'], value, path, partial, false));
    }
    if (Array.isArray(schema['oneOf'])) {
      problems.push(...this.checkAlternatives(schema['oneOf'], value, path, partial, !partial));
    }
    return problems;
  }

  private resolveRef(reference: string): unknown {
    const prefix = '#/$defs/';
    return reference.startsWith(prefix) ? this.defs[reference.slice(prefix.length)] : reference === '#' ? this.schema : undefined;
  }

  private checkType(type: unknown, value: unknown, path: string): SchemaProblem | null {
    const types = typeof type === 'string' ? [type] : Array.isArray(type) ? type.filter(item => typeof item === 'string') : [];
    if (types.length === 0 || types.some(name => hasType(name, value))) {
      return null;
    }
    const problem = { path, message: `must be ${types.map(name => TYPE_WORDS[name] ?? name).join(' or ')}` };
    // a decimal where a whole number goes is a wrong detail of a number
    return typeof value === 'number' && types.includes('integer') ? problem : this.markOtherForm(problem);
  }

  private markOtherForm(problem: SchemaProblem): SchemaProblem {
    this.otherForm.add(problem);
    return problem;
  }

  private checkValue(schema: JsonObject, value: unknown, path: string): SchemaProblem[] {
    const problems: SchemaProblem[] = [];
    if (Array.isArray(schema['enum']) && !schema['enum'].some(option => option === value)) {
      problems.push(this.markOtherForm({ path, message: `must be one of: ${schema['enum'].map(option => JSON.stringify(option)).join(', ')}` }));
    }
    if ('const' in schema && schema['const'] !== value) {
      problems.push(this.markOtherForm({ path, message: `must be ${JSON.stringify(schema['const'])}` }));
    }
    if (typeof value === 'number') {
      if (typeof schema['exclusiveMinimum'] === 'number' && value <= schema['exclusiveMinimum']) {
        problems.push({ path, message: `must be greater than ${schema['exclusiveMinimum']}` });
      }
      if (typeof schema['minimum'] === 'number' && value < schema['minimum']) {
        problems.push({ path, message: `must be at least ${schema['minimum']}` });
      }
      if (typeof schema['maximum'] === 'number' && value > schema['maximum']) {
        problems.push({ path, message: `must be at most ${schema['maximum']}` });
      }
    }
    if (typeof value === 'string' && typeof schema['minLength'] === 'number' && value.length < schema['minLength']) {
      problems.push({ path, message: 'must not be empty' });
    }
    if (typeof value === 'string' && typeof schema['pattern'] === 'string' && !new RegExp(schema['pattern'], 'u').test(value)) {
      problems.push(this.markOtherForm({ path, message: 'is not a value the game knows' }));
    }
    return problems;
  }

  private checkObject(schema: JsonObject, value: unknown, path: string, partial: boolean): SchemaProblem[] {
    if (!isRecord(value)) {
      return [];
    }
    const problems: SchemaProblem[] = [];
    if (!partial) {
      for (const key of asList(schema['required'])) {
        if (typeof key === 'string' && value[key] === undefined) {
          problems.push({ path: `${path}/${key}`, message: 'is required' });
        }
      }
    }
    if (isRecord(schema['properties'])) {
      for (const [key, propertySchema] of Object.entries(schema['properties'])) {
        if (value[key] !== undefined) {
          problems.push(...this.check(propertySchema, value[key], `${path}/${key}`, partial));
        }
      }
    }
    const keys = Object.keys(value).filter(key => value[key] !== undefined);
    if (schema['additionalProperties'] === false) {
      const known = asRecord(schema['properties']);
      for (const key of keys.filter(name => !Object.hasOwn(known, name))) {
        problems.push({ path: `${path}/${key}`, message: UNKNOWN_KEY });
      }
    }
    if (typeof schema['minProperties'] === 'number' && keys.length < schema['minProperties']) {
      problems.push({ path, message: 'must not be empty' });
    }
    if (typeof schema['maxProperties'] === 'number' && keys.length > schema['maxProperties']) {
      problems.push({ path, message: `must have at most ${schema['maxProperties']} key${schema['maxProperties'] === 1 ? '' : 's'}` });
    }
    return problems;
  }

  private checkArray(schema: JsonObject, value: unknown, path: string, partial: boolean): SchemaProblem[] {
    if (!Array.isArray(value)) {
      return [];
    }
    const problems: SchemaProblem[] = [];
    if (typeof schema['minItems'] === 'number' && value.length < schema['minItems']) {
      problems.push({ path, message: `must have at least ${schema['minItems']} item${schema['minItems'] === 1 ? '' : 's'}` });
    }
    if (typeof schema['maxItems'] === 'number' && value.length > schema['maxItems']) {
      problems.push({ path, message: `must have at most ${schema['maxItems']} item${schema['maxItems'] === 1 ? '' : 's'}` });
    }
    if (schema['items'] !== undefined) {
      value.forEach((item, index) => problems.push(...this.check(schema['items'], item, `${path}/${index}`, partial)));
    }
    return problems;
  }

  /**
   * `anyOf` and `oneOf`. When no alternative fits, it reports the problems of the closest one: an alternative whose
   * type fits, that takes the value's own keys if any does, with the fewest problems. Alternatives that only lack a property are reported together ("needs min or
   * max").
   */
  private checkAlternatives(alternatives: unknown[], value: unknown, path: string, partial: boolean, exactlyOne: boolean): SchemaProblem[] {
    const results = alternatives.map(alternative => this.check(alternative, value, path, partial));
    const matches = results.filter(problems => problems.length === 0).length;
    if (matches === 1 || (matches > 1 && !exactlyOne)) {
      return [];
    }
    if (matches > 1) {
      return [{ path, message: 'matches more than one allowed form' }];
    }
    const onlyMissing = results.every(problems => problems.length === 1 && problems[0].message === 'is required');
    if (onlyMissing) {
      const keys = results.map(problems => problems[0].path.slice(path.length + 1));
      return [{ path, message: `needs ${keys.join(' or ')}` }];
    }
    const typeFits = results.filter(problems => !problems.some(problem => problem.path === path && this.otherForm.has(problem)));
    if (typeFits.length === 0) {
      return [this.markOtherForm({ path, message: 'is not one of the allowed forms' })];
    }
    // an alternative whose own keys are missing (`{required: [...]}` at this level) does not apply to the value
    const missesOwnKeys = (problems: SchemaProblem[]) => problems.every(problem =>
      (problem.message === 'is required' && isDirectChild(problem.path, path)) || (problem.path === path && problem.message.startsWith('needs ')));
    const applying = typeFits.filter(problems => !missesOwnKeys(problems));
    const missesOrRejectsKeys = (problems: SchemaProblem[]) => problems.some(problem =>
      isDirectChild(problem.path, path) && (problem.message === 'is required' || problem.message === UNKNOWN_KEY));
    const possible = applying.length > 0 ? applying : typeFits;
    const sameKeys = possible.filter(problems => !missesOrRejectsKeys(problems));
    const candidates = sameKeys.length > 0 ? sameKeys : possible;
    return candidates.reduce((best, problems) => problems.length < best.length ? problems : best);
  }
}

function isDirectChild(childPath: string, path: string): boolean {
  return childPath.startsWith(`${path}/`) && !childPath.slice(path.length + 1).includes('/');
}

function asList(value: unknown): unknown[] {
  return Array.isArray(value) ? (value as unknown[]) : [];
}

function hasType(type: string, value: unknown): boolean {
  switch (type) {
    case 'integer': return typeof value === 'number' && Number.isInteger(value);
    case 'number': return typeof value === 'number' && Number.isFinite(value);
    case 'boolean': return typeof value === 'boolean';
    case 'string': return typeof value === 'string';
    case 'object': return isRecord(value);
    case 'array': return Array.isArray(value);
    case 'null': return value === null;
    default: return true;
  }
}
