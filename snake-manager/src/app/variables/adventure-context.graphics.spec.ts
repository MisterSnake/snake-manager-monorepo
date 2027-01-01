import { TestBed } from '@angular/core/testing';
import { stubEngine, stubGraphics } from '../../testing/graphics';
import { EngineLoaderService } from '../engine/engine-loader.service';
import { AdventureContext } from './adventure-context';

describe('AdventureContext variables for graphics (spec: graphic-templates, Variables in the preview)', () => {
  function create(loader: object) {
    TestBed.configureTestingModule({ providers: [AdventureContext, { provide: EngineLoaderService, useValue: loader }] });
    return TestBed.inject(AdventureContext);
  }

  it('calculates them once per map and device, and again for another configuration', async () => {
    const stub = stubGraphics();
    const context = create(stub.loader);
    const first = { custom_maps: [{}] };
    context.update(first);
    const values = await context.graphicVariables(0, 'general');
    expect(await context.graphicVariables(null, 'desktop')).toBe(values);
    expect(stub.variables).toHaveBeenCalledExactlyOnceWith(first, { mapa: 1, dispositivo: 'desktop' });
    await context.graphicVariables(0, 'mobile');
    expect(stub.variables).toHaveBeenLastCalledWith(first, { mapa: 1, dispositivo: 'mobile' });
    const second = { custom_maps: [{}, {}] };
    context.update(second);
    await context.graphicVariables(1, 'desktop');
    expect(stub.variables).toHaveBeenLastCalledWith(second, { mapa: 2, dispositivo: 'desktop' });
  });

  it('gives none when the adventure could not be expanded, the engine cannot tell, or there is no engine', async () => {
    const stub = stubGraphics();
    const context = create(stub.loader);
    context.expanded.set(null);
    expect(await context.graphicVariables(0, 'general')).toBeNull();
    stub.variables.mockImplementation(() => { throw new Error('unreadable'); });
    context.expanded.set({});
    expect(await context.graphicVariables(0, 'general')).toBeNull();
    TestBed.resetTestingModule();
    expect(await create({ loadGraphicsTools: () => Promise.resolve(null) }).graphicVariables(0, 'general')).toBeNull();
  });
});

describe('AdventureContext with graphics in use (spec: graphic-assignment)', () => {
  const definition = { animation: [{ sphere: { size: 5 } }] };

  function create() {
    const stub = stubEngine();
    TestBed.configureTestingModule({ providers: [AdventureContext, { provide: EngineLoaderService, useValue: stub.loader }] });
    return { context: TestBed.inject(AdventureContext), warn: stub.loader.warnIfUnsupported };
  }

  it('asks for an engine that takes them, and only then', async () => {
    const { context, warn } = create();
    await context.refresh({ general_configurations: { general: { appearance: { graphic_defaults: { item: 'coin' } } } } });
    expect(warn).not.toHaveBeenCalled();
    await context.refresh({ general_configurations: { general: { appearance: { graphic_defaults: { item: { entity: definition } } } } } });
    expect(warn).toHaveBeenCalledExactlyOnceWith('graphics');
  });

  it('asks for an engine with styles for a separate background (spec: Older engine)', async () => {
    const { context, warn } = create();
    await context.refresh({ custom_maps: [{ general: { background_base_color: { red: 0, green: 0, blue: 0 } } }] });
    expect(warn).toHaveBeenCalledExactlyOnceWith('styles');
  });

  it("warns about the game's graphics with settings, which an older engine ignores", async () => {
    const { context, warn } = create();
    await context.refresh({ custom_maps: [{ general: { fruit_list: [{ x: 0, y: 0, graphic: { entity: { default_graphic: {} } } }] } }] });
    expect(warn).toHaveBeenCalledExactlyOnceWith('styles');
  });

  it("warns once about the settings of the game's effects, and not about styles (spec: Engine without effect settings)", async () => {
    const { context, warn } = create();
    const crash = (graphic: object) => ({ custom_maps: [{ general: { appearance: { graphic_defaults: { walls: { on_player_crash: graphic } } } } }] });
    await context.refresh(crash({ animation: [], duration: 3 }));
    expect(warn.mock.calls).toEqual([['graphics']]);
    warn.mockClear();
    await context.refresh(crash({ default_graphic: { duration: 30 } }));
    expect(warn).toHaveBeenCalledExactlyOnceWith('effectSettings');
  });

  it('asks for an engine with colour formulas for one in the use of a graphic or in a template (spec: Older engine)', async () => {
    const { context, warn } = create();
    const formula = { darken: { color: '{{map_base_color}}', quantity: 20 } };
    await context.refresh({ custom_maps: [{ general: {
      define_templates: [{ template_name: 'gem', template_value: { animation: [] } }], appearance: { graphic_defaults: { item: { entity: { template: { template_name: 'gem', main: formula } } } } }
    } }] });
    expect(warn).toHaveBeenCalledWith('colorFormulas');
    warn.mockClear();
    await context.refresh({ custom_maps: [{ general: { define_templates: [{ template_name: 'gem', template_value: { animation: [{ circle: { color: '{{cell_generated_color}}' } }] } }] } }] });
    expect(warn).toHaveBeenCalledWith('colorFormulas');
  });

  it('gives the styles in effect by map and device, setting by setting', async () => {
    const { context } = create();
    const style = (spheres: object) => ({ appearance: { graphic_styles: { spheres } } });
    const cave = { template_name: 'cave', template_value: style({ softness: 7, light_colors: [] }) };
    context.update({
      general_configurations: { general: { ...style({ softness: 1, degradation_direction: 10 }), define_templates: [cave] }, mobile: style({ softness: 2 }) },
      custom_maps: [{ general: {}, mobile: style({ light_colors: [{ red: 1 }] }) }, { general: { template: 'cave' }, mobile: {} }]
    });
    expect(await context.graphicStyles(null, 'general')).toEqual({ spheres: { softness: 1, degradation_direction: 10 } });
    expect(await context.graphicStyles(0, 'general')).toEqual({ spheres: { softness: 1, degradation_direction: 10 } });
    expect(await context.graphicStyles(0, 'mobile')).toEqual({ spheres: { light_colors: [{ red: 1 }], softness: 2, degradation_direction: 10 } });
    // a profile
    expect(await context.graphicStyles(1, 'mobile')).toEqual({ spheres: { light_colors: [], softness: 7, degradation_direction: 10 } });
  });

  it('gives the appearance of the sections read after one, in the order of the game', async () => {
    const { context } = create();
    const look = (name: string) => ({ appearance: { graphic_defaults: { item: name } } });
    context.update({
      general_configurations: { general: look('global'), mobile: look('global mobile') },
      custom_maps: [{ general: look('map'), mobile: { ...look('own'), template: 'cave' } }]
    });
    // the profile is not defined: nothing can be resolved
    expect(await context.inheritedAppearances(0, 'mobile')).toBeNull();
    context.update({
      general_configurations: {
        general: { ...look('global'), define_templates: [{ template_name: 'cave', template_value: look('profile') }] }, mobile: look('global mobile')
      },
      custom_maps: [{ general: look('map'), mobile: { ...look('own'), template: 'cave' } }]
    });
    const names = async (map: number | null, device: 'general' | 'mobile') => (await context.inheritedAppearances(map, device))!
      .map(({ source, appearance }) => [source, (appearance as { graphic_defaults: { item: string } } | undefined)?.graphic_defaults.item]);
    expect(await names(0, 'mobile')).toEqual([
      ["this section's profile", 'profile'], ["the map's general section", 'map'], ["the adventure's mobile section", 'global mobile'], ["the adventure's general section", 'global']
    ]);
    expect(await names(0, 'general')).toEqual([["this section's profile", undefined], ["the adventure's general section", 'global']]);
    expect(await names(null, 'mobile')).toEqual([["this section's profile", undefined], ["the adventure's general section", 'global']]);
    expect(await names(null, 'general')).toEqual([["this section's profile", undefined]]);
  });
});
