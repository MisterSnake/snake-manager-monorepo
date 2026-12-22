import { withoutSectionIds } from '../../testing/section-ids';
import { GlobalAdventure } from './globalAdventure';
import { TemplateDefinition, TemplateLibrary, findInnerTemplateUses, renameInnerTemplateUses } from './templateLibrary';
import { TemplateUse, isLibrarySource, referenceTo } from './templateUse';
import { applyTemplateRenames, findTemplateUses } from '../variables/template-registry';

/** Inner templates in the editor's models (spec: inner-templates). */
describe('Inner templates', () => {
  const golden = {
    template_name: 'golden', _editor: { kind: 'fruit_item' }, template_value: { on_eat: { inner_template: { template_name: 'bonus', points: 5 } } },
    inner_templates: [
      { template_name: 'bonus', _editor: { kind: 'action_list' }, template_value: [{ inner_template: 'points' }] },
      { template_name: 'points', _editor: { kind: 'action_list' }, template_value: [] }
    ]
  };

  function roundTrip(configuration: unknown): unknown {
    const adventure = new GlobalAdventure();
    adventure.loadConfiguration(configuration);
    return withoutSectionIds(adventure.getSnakeParams());
  }

  describe('the list (Inner template list)', () => {
    it('loads and saves a map template with inner templates unchanged (Map template with an inner template)', () => {
      const configuration = { general_configurations: { general: { define_templates: [golden] } } };
      expect(roundTrip(configuration)).toEqual(configuration);
      const definition = TemplateDefinition.fromConfiguration(golden);
      expect(definition.inner.definitions.map(d => [d.name, d.kind, d.isInner])).toEqual([['bonus', 'action_list', true], ['points', 'action_list', true]]);
    });

    it('saves an inner template added in the editor', () => {
      const definition = TemplateDefinition.create('golden', 'fruit_item', {});
      definition.inner.definitions.push(TemplateDefinition.create('bonus', 'action_list', [{ add_score: 1 }], true));
      expect(definition.getSnakeParams()).toEqual({
        template_name: 'golden', _editor: { kind: 'fruit_item' }, template_value: {},
        inner_templates: [{ template_name: 'bonus', _editor: { kind: 'action_list' }, template_value: [{ add_score: 1 }] }]
      });
    });

    it('writes no list for a template without inner templates', () => {
      expect(TemplateDefinition.create('plain', 'number', 3).getSnakeParams()).toEqual({ template_name: 'plain', _editor: { kind: 'number' }, template_value: 3 });
    });

    it('marks a repeated name invalid and does not save it (Repeated inner name)', () => {
      const definition = TemplateDefinition.create('golden', 'fruit_item', {});
      const first = TemplateDefinition.create('bonus', 'number', 1, true);
      const second = TemplateDefinition.create('bonus', 'number', 2, true);
      definition.inner.definitions.push(first, second);
      expect([...definition.inner.invalid()]).toEqual([second]);
      expect(definition.getSnakeParams()).toEqual(expect.objectContaining({
        inner_templates: [{ template_name: 'bonus', _editor: { kind: 'number' }, template_value: 1 }]
      }));
    });

    it('refuses the reserved prefix in an inner template name (Reserved inner template name)', () => {
      const library = TemplateLibrary.from([{ template_name: '__it_1_bonus', template_value: 1 }], true);
      expect(library.invalid().size).toBe(1);
      expect(library.validValues()).toEqual([]);
    });

    it('keeps, unread, a list an inner template holds (Nested inner list)', () => {
      const nested = { template_name: 'bonus', template_value: 1, inner_templates: [{ template_name: 'deep', template_value: 2 }] };
      const definition = TemplateDefinition.fromConfiguration(nested, true);
      expect(definition.inner.definitions).toEqual([]);
      expect(definition.getSnakeParams()).toEqual(nested);
    });
  });

  describe('the reference form (Inner template reference form)', () => {
    it('reads both forms as inner template uses', () => {
      const plain = TemplateUse.fromConfiguration({ inner_template: 'bonus' });
      const withParameters = TemplateUse.fromConfiguration({ inner_template: { template_name: 'bonus', points: 5 } });
      expect(plain?.source).toBe('inner');
      expect(plain?.name).toBe('bonus');
      expect(withParameters?.source).toBe('inner');
      expect(isLibrarySource(plain?.source)).toBe(false);
      expect(referenceTo({ name: 'bonus', source: 'inner' })).toEqual({ inner_template: 'bonus' });
    });

    it('round-trips an inner use, with parameters and overrides, in every place a template use goes', () => {
      const use = { inner_template: { template_name: 'zone', size: 2 } };
      const section = {
        template: { inner_template: 'profile' },
        default_strategy_item_fail: [{ inner_template: 'search', margin: 1 }, { type: 'give_up', expand: false }],
        on_start: { inner_template: { template_name: 'start', points: 3 } },
        on_finish: [{ inner_template: 'finish', add_score: 2 }],
        fruit_list: [
          use,
          { inner_template: 'gold', x: 1, y: 2 },
          { t_complement: [{ inner_template: 'gold' }, { template: 'silver' }], x: 3 },
          { x: { inner_template: 'col' }, y: { inner_template: { template_name: 'row', base: 1 } } },
          { conditions: { inner_template: 'when' }, fail: { inner_template: 'search' } }
        ]
      };
      const configuration = {
        general_configurations: { general: { default_strategy_item_fail: { inner_template: 'search' } } },
        custom_maps: [{ name: 'm', general: section }]
      };
      expect(roundTrip(configuration)).toEqual(configuration);
    });
  });

  describe('uses and renames inside a container (Renaming and removing an inner template)', () => {
    it('lists the uses of an inner template in its container only (Use inside an inner template)', () => {
      const container = TemplateDefinition.fromConfiguration(golden);
      expect(findInnerTemplateUses(container, 'points')).toEqual(['the inner template "bonus"']);
      expect(findInnerTemplateUses(container, 'bonus')).toEqual(['the template "golden"']);
      expect(findInnerTemplateUses(container, 'other')).toEqual([]);
    });

    it('renames the uses in its container (Renaming)', () => {
      const container = TemplateDefinition.fromConfiguration(golden);
      container.value = { on_eat: { inner_template: 'points' }, on_put: { inner_template: { template_name: 'points', n: 1 } } };
      renameInnerTemplateUses(container, 'points', 'score');
      expect(container.value).toEqual({ on_eat: { inner_template: 'score' }, on_put: { inner_template: { template_name: 'score', n: 1 } } });
      expect(container.inner.definitions[0].value).toEqual([{ inner_template: 'score' }]);
    });

    it('finds and renames a section template used inside an inner template (Use inside an inner template)', () => {
      const extra = { template_name: 'extra', _editor: { kind: 'action_list' }, template_value: [] };
      const withUse = structuredClone(golden);
      withUse.inner_templates[1].template_value = [{ template: 'extra' }] as never[];
      const configuration = { general_configurations: { general: { define_templates: [extra, withUse] } } };
      expect(findTemplateUses(configuration, 'extra', null, 'general').length).toBe(1);
      const renamed = applyTemplateRenames(configuration, [{ from: 'extra', to: 'more', mapIndex: null, device: 'general' }]);
      expect(JSON.stringify(renamed)).toContain('{"template":"more"}');
    });

    it('does not rename an inner template when a section template of that name is renamed', () => {
      const points = { template_name: 'points', _editor: { kind: 'action_list' }, template_value: [] };
      const configuration = { general_configurations: { general: { define_templates: [points, golden] } } };
      const renamed = applyTemplateRenames(configuration, [{ from: 'points', to: 'score', mapIndex: null, device: 'general' }]);
      expect(JSON.stringify(renamed)).toContain('{"inner_template":"points"}');
    });
  });
});
