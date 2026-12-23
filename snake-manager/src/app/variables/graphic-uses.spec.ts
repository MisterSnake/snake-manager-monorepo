import { sampleGraphic } from '../../testing/graphics';
import { applyConversion } from './template-conversion';
import { applyTemplateRenames, collectTemplateEntries, findTemplateUses, visibleTemplates } from './template-registry';

const wall = sampleGraphic('graphic_wall');
const definition = (name: string, inner: object[] = []) => ({
  template_name: name, _editor: { kind: 'graphic_wall', parameters: wall.parameter_info }, template_value: wall.template,
  ...(inner.length > 0 && { inner_templates: inner })
});
const configuration = (reference: object) => ({
  general_configurations: { general: { appearance: { graphic_defaults: { walls: { entity: { template: 'Ice' } } } } } },
  custom_maps: [{
    general: {
      define_templates: [definition('Ice')],
      appearance: { graphic_defaults: { walls: { entity: reference, regions: [{ x: 0, entity: reference }] } } },
      walls: [[1]], fruit_list: [{ x: 0, y: 0, graphic: { entity: reference, on_eat: { template: 'Sparks' } } }]
    }
  }]
});

describe('Uses of graphic templates', () => {
  it('finds a default, a zone and an item, not those of another section', () => {
    expect(findTemplateUses(configuration({ template: 'Ice' }), 'Ice', 0, 'general')).toEqual([
      'custom_maps[0].general.appearance.graphic_defaults.walls.entity',
      'custom_maps[0].general.appearance.graphic_defaults.walls.regions[0].entity',
      'custom_maps[0].general.fruit_list[0].graphic.entity'
    ]);
  });

  it.each([
    [{ template: 'Ice' }, { template: 'Snow' }],
    [{ template: { template_name: 'Ice', size: 80 } }, { template: { template_name: 'Snow', size: 80 } }]
  ])('renames them, with their parameters', (before, after) => {
    expect(applyTemplateRenames(configuration(before), [{ from: 'Ice', to: 'Snow', mapIndex: 0, device: 'general' }])).toEqual(configuration(after));
  });

  it('points them at the user template a conversion creates', () => {
    const converted = applyConversion(configuration({ template: 'Ice' }), [{ name: 'Ice', mapIndex: 0, device: 'general', id: 'abc' }]);
    const text = JSON.stringify(asMap(converted));
    expect(text.match(/"user_template":"abc"/g)).toHaveLength(3);
    expect(text).not.toContain('"template":"Ice"');
  });

  it('gives each option what drawing it takes', () => {
    const options = visibleTemplates(collectTemplateEntries({ custom_maps: [{ general: { define_templates: [definition('Ice', wall.inner_templates)] } }] }), 0, 'desktop');
    expect(options[0].content).toEqual({ body: wall.template, inner: wall.inner_templates, info: wall.parameter_info });
  });
});

function asMap(value: unknown): unknown {
  return (value as { custom_maps: unknown[] }).custom_maps[0];
}
