import { sampleGraphic, stubGraphics } from '../../testing/graphics';
import { resolveGraphic } from './graphic-resolution';

describe('resolveGraphic', () => {
  const { tools } = stubGraphics();
  const resolve = (body: unknown, inner: unknown[] = [], values = {}) => resolveGraphic(body, inner, values, tools.resolverConfiguracion);

  it('passes a parameter through an inner template, with its default or a given value', () => {
    const head = sampleGraphic('graphic_snake_head');
    const eyeSizes = (values: object) => (resolve(head.template, head.inner_templates, values) as { animation: { circle?: { size: number } }[] })
      .animation.slice(1, 3).map(frame => frame.circle?.size);
    expect(eyeSizes({})).toEqual([26, 26]);
    expect(eyeSizes({ eye_size: 30 })).toEqual([30, 30]);
  });

  it('gives the engine a configuration with only the graphic and its inner templates, as local ones', () => {
    const seen: unknown[] = [];
    const inner = { template_name: 'eye', _editor: { kind: 'graphic_frame' }, template_value: { circle: {} } };
    resolveGraphic({ animation: [{ inner_template: 'eye' }] }, [inner], {}, configuration => {
      seen.push(configuration);
      return { general_configurations: {}, custom_map: null };
    });
    expect(seen).toEqual([{
      general_configurations: {
        general: {
          define_templates: [
            { template_name: 'eye', template_value: { circle: {} } },
            { template_name: '__ut_graphic', template_value: { animation: [{ template: 'eye' }] } }
          ],
          _editor_preview: { template: { template_name: '__ut_graphic' } }
        }
      }
    }]);
  });

  it('leaves the template as it was', () => {
    const head = sampleGraphic('graphic_snake_head');
    resolve(head.template, head.inner_templates, { eye_size: 30 });
    expect(head).toEqual(sampleGraphic('graphic_snake_head'));
  });
});
