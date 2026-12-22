// The cases the API's tests run too (`snake-api/test/flatten.test.js`): both sides apply the same naming rule.
import cases from '../../../../snake-api/test/fixtures/flatten-cases.json';
import { BroughtTemplate, FlattenContainer, flattenTemplates } from './flatten-templates';

interface FlattenCase {
  description: string;
  use: 'template' | 'user_template';
  container: FlattenContainer;
  brought: BroughtTemplate[];
  expected: unknown;
}

describe('Flattening templates into inner templates (spec: inner-templates, Naming when templates become inner templates)', () => {
  for (const flattenCase of cases as unknown as FlattenCase[]) {
    it(flattenCase.description, () => {
      const brought = flattenCase.brought.map(template => ({ ...template, kind: template.kind ?? null }));
      expect(flattenTemplates(flattenCase.container, brought, flattenCase.use)).toEqual(flattenCase.expected);
    });
  }

  it('leaves the values it was given unchanged', () => {
    const container = { template: { fail: { template: 'safe' } } };
    const brought = [{ key: 'safe', name: 'safe', kind: 'fail_strategy_list', template: [] }];
    const before = structuredClone({ container, brought });
    flattenTemplates(container, brought, 'template');
    expect({ container, brought }).toEqual(before);
  });
});
