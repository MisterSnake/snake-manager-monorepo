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
