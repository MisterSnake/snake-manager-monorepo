import { buildMapTestConfiguration } from './build-map-test-configuration';

describe('buildMapTestConfiguration', () => {
  const adventure = () => ({
    general_configurations: { general: { lives: 2 } },
    custom_maps: [{ name: 'first' }, { name: 'second' }, { name: 'third' }]
  });

  it.each([
    [2, [{}, { name: 'second' }]],
    [4, [{}, {}, {}, { name: 'second' }]]
  ])('places the second map as level %i', (level, maps) => {
    const { configuration, options } = buildMapTestConfiguration(adventure(), 1, level);

    expect(configuration.custom_maps).toEqual(maps);
    expect(configuration.general_configurations).toEqual({ general: { lives: 2 } });
    expect(options).toEqual({ mapa: level, singleMap: true });
  });

  it('does not change the adventure', () => {
    const input = adventure();

    const { configuration } = buildMapTestConfiguration(input, 0, 1);
    (configuration.custom_maps as { name: string }[])[0].name = 'changed';

    expect(input).toEqual(adventure());
  });
});
