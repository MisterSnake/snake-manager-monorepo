import { TestBed } from '@angular/core/testing';
import { stubGraphics } from '../../testing/graphics';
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
