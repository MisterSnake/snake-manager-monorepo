import { sampleGraphic } from '../../testing/graphics';
import { graphicControls, graphicSituations, readsVariables, withoutGraphicContent } from './graphicTemplate';
import { TEMPLATE_KINDS, TemplateDefinition, isGraphicKind, kindLabel } from './templateLibrary';
import { GlobalAdventure } from './globalAdventure';
import { withoutSectionIds } from '../../testing/section-ids';

const frame = (conditions?: unknown) => ({ circle: { size: 10 }, ...(conditions !== undefined && { conditions }) });

describe('Graphic templates (spec: graphic-templates)', () => {
  it('has labels for its types, and none is offered when adding a template by hand (Adding a template by hand)', () => {
    expect(kindLabel('graphic_wall')).toBe('Wall graphic');
    expect(TEMPLATE_KINDS.some(({ kind }) => isGraphicKind(kind))).toBe(false);
  });

  it('keeps the description and the parameter information of a map graphic, in a load-then-save round trip', () => {
    const wall = sampleGraphic('graphic_wall');
    const entry = {
      template_name: 'bricks', _editor: { kind: 'graphic_wall', description: wall.description, parameters: wall.parameter_info, other: 1 },
      template_value: wall.template, inner_templates: [{ template_name: 'tone', _editor: { kind: 'graphic_color' }, template_value: { red: 1 } }]
    };
    const definition = TemplateDefinition.fromConfiguration(entry);
    expect(definition.description).toBe(wall.description);
    expect(definition.parameterInfo).toEqual(wall.parameter_info);
    expect(definition.getSnakeParams()).toEqual(entry);

    const configuration = {
      general_configurations: { general: {
        define_templates: [entry], appearance: { graphic_defaults: { walls: { template: 'bricks' } } }
      } },
      custom_maps: [{ name: 'One', general: { define_templates: [{ ...entry, template_name: 'gem', _editor: { kind: 'graphic_item' } }] } }]
    };
    const adventure = new GlobalAdventure();
    adventure.loadConfiguration(structuredClone(configuration));
    expect(withoutSectionIds(adventure.getSnakeParams())).toMatchObject(configuration);
  });

  it('changes and clears the description', () => {
    const definition = TemplateDefinition.create('gem', 'graphic_item', {});
    definition.description = 'Shiny';
    expect(definition.getSnakeParams()).toEqual({ template_name: 'gem', _editor: { kind: 'graphic_item', description: 'Shiny' }, template_value: {} });
    definition.description = '';
    expect(definition.getSnakeParams()).toEqual({ template_name: 'gem', _editor: { kind: 'graphic_item' }, template_value: {} });
  });

  it('lists the controls of its information, then the parameters without any, by their default', () => {
    const parameter = (name: string, default_value: unknown) => ({ template_parameter: name, default_value });
    const body = { a: parameter('size', 80), b: parameter('tone', { red: 3 }), c: parameter('frames', []), d: [parameter('turns', 2), parameter('size', 5)] };
    expect(graphicControls(body, [{ name: 'turns', label: 'Turns', type: 'number', min: 1 }, { name: 'gone', label: 'Gone', type: 'number' }], 'graphic_item')).toEqual([
      { name: 'turns', label: 'Turns', type: 'number', min: 1, value: 2 },
      { name: 'size', label: 'size', type: 'number', value: 80 },
      { name: 'tone', label: 'tone', type: 'color', value: { red: 3 } }
    ]);
  });

  it('has a control for a colour whose default is a variable or a formula, with the colour of each wall only in walls', () => {
    const parameter = (name: string, default_value: unknown) => ({ template_parameter: name, default_value });
    const darker = { darken: { color: '{{map_base_color}}', quantity: 20 } };
    const body = [parameter('main', '{{cell_generated_color}}'), parameter('edge', darker), parameter('level', '{{map_current_level}}'), parameter('size', 5)];
    const names = (kind: string) => graphicControls(body, [], kind).map(({ name, type, value, wall }) => [name, type, value, wall]);
    expect(names('graphic_wall')).toEqual([['main', 'color', '{{cell_generated_color}}', true], ['edge', 'color', darker, true], ['size', 'number', 5, undefined]]);
    expect(names('graphic_item').map(row => row[3])).toEqual([undefined, undefined, undefined]);
  });

  it('knows whether a graphic reads the map, but not its cell', () => {
    expect(readsVariables({ animation: [{ circle: { color: { darken: { color: '{{cell_generated_color}}' } } } }] })).toBe(true);
    expect(readsVariables({ animation: [{ circle: { color: '{{map_base_color}}' } }] })).toBe(true);
    expect(readsVariables({ animation: [{ circle: { size: '{{x}}' } }] })).toBe(false);
  });

  describe('situations drawn differently', () => {
    it('lists the values its frames name, with one name for each', () => {
      const head = { rotate: true, animation: [frame(), frame({ action: 'eat_fruit' }), frame([{ state: 'death' }, { state: 'frozen' }]),
        { circle: { conditions: { action: 'crashing_wall', state: 'any' } } }] };
      const { direction, state, action } = graphicSituations('graphic_snake_head', head);
      expect(direction).toEqual(['right', 'down', 'left', 'up']);
      expect(action).toEqual(['moving', 'eating', 'crashing_wall']);
      // frozen and dead show the same frames
      expect(state).toEqual(['normal', 'frozen']);
    });

    it('leaves nothing to choose where it looks the same (Head without variants)', () => {
      const one = { direction: ['right'], state: ['normal'], action: ['moving'] };
      expect(graphicSituations('graphic_snake_head', { animation: frame() })).toEqual(one);
      expect(graphicSituations('graphic_snake_head', { animation: [frame([{ state: 'normal' }, { state: 'initial' }])] })).toEqual(one);
      // an item has no situation, whatever its frames say
      expect(graphicSituations('graphic_item', { rotate: true, animation: [frame({ state: 'dead' })] })).toEqual(one);
    });

    it('gives the body no action and an enemy only its direction, as the game does', () => {
      const graphic = { animation: [frame({ direction: 'up' }), frame({ state: 'dead' }), frame({ action: 'eating' })] };
      expect(graphicSituations('graphic_snake_body', graphic)).toEqual({ direction: ['right', 'up'], state: ['normal', 'dead'], action: ['moving'] });
      expect(graphicSituations('graphic_enemy', graphic)).toEqual({ direction: ['right', 'up'], state: ['normal'], action: ['moving'] });
    });
  });

  it('leaves the content of graphic templates out of the JSON shown, also inside other templates', () => {
    const item = (name: string, kind: string, value: unknown, more = {}) => ({ template_name: name, _editor: { kind }, template_value: value, ...more });
    const configuration = { general_configurations: { general: { define_templates: [
      item('gem', 'graphic_item', { animation: ['secret'] }, { inner_templates: [item('eye', 'graphic_frame', 'secret')] }),
      item('gold', 'fruit_item', { x: 1 }, { inner_templates: [item('coin', 'graphic_item', 'secret'), item('shine', 'graphic_color', 'secret')] })
    ] } } };
    const shown = withoutGraphicContent(configuration);
    expect(JSON.stringify(shown)).not.toContain('secret');
    expect(shown.general_configurations.general.define_templates[1]).toMatchObject({ template_name: 'gold', template_value: { x: 1 } });
    expect(JSON.stringify(configuration)).toContain('secret');
  });
});
