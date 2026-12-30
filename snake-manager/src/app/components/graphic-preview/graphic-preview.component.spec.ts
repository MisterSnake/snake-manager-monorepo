import { ComponentFixture, TestBed } from '@angular/core/testing';
import { noGraphics, sampleGraphic, stubGraphics } from '../../../testing/graphics';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import type { ProblemaGrafica } from '../../engine/snake-engine';
import { GraphicPreviewComponent } from './graphic-preview.component';

describe('GraphicPreviewComponent (spec: graphic-templates)', () => {
  let fixture: ComponentFixture<GraphicPreviewComponent>;
  let element: HTMLElement;

  async function render(inputs: Record<string, unknown>, loader: object) {
    TestBed.configureTestingModule({ providers: [{ provide: EngineLoaderService, useValue: loader }] });
    fixture = TestBed.createComponent(GraphicPreviewComponent);
    Object.entries(inputs).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
    element = fixture.nativeElement;
    fixture.detectChanges();
    await settle();
  }
  async function settle() {
    await new Promise(resolve => setTimeout(resolve));
    fixture.detectChanges();
  }
  const of = (type: string) => {
    const { template, inner_templates } = sampleGraphic(type);
    return { kind: type, body: template, inner: inner_templates };
  };
  const options = (id: string) => Array.from(element.querySelectorAll<HTMLOptionElement>(`#${id} option`), option => option.value);
  const choose = (id: string, value: string) => {
    const select = element.querySelector<HTMLSelectElement>('#' + id)!;
    select.value = value;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };

  it('draws the graphic, animated, with the engine (Animated graphic)', async () => {
    const stub = stubGraphics();
    await render(of('graphic_wall'), stub.loader);
    expect(stub.previews).toHaveLength(1);
    const [preview] = stub.previews;
    expect(preview.canvas).toBe(element.querySelector('canvas'));
    expect(preview.canvas.hidden).toBe(false);
    expect(preview.options.tipo).toBe('wall');
    expect(preview.options.autoReproducir).not.toBe(false);
    expect((preview.definition['animation'] as unknown[]).length).toBe(3);
    // outside an adventure there are no styles
    expect(preview.options).not.toHaveProperty('estilos');
  });

  it('shows new values in the same preview, without the parameters left in it (Another colour)', async () => {
    const stub = stubGraphics();
    await render(of('graphic_snake_body'), stub.loader);
    const blue = { red: 0, green: 0, blue: 255 };
    fixture.componentRef.setInput('values', { skin: blue });
    fixture.detectChanges();
    expect(stub.previews).toHaveLength(1);
    expect(stub.previews[0].definition['animation']).toMatchObject([{ sphere: { color: blue } }, {}]);
  });

  it('says it cannot be shown when the engine finds an error, without the detail (Graphic that cannot be drawn)', async () => {
    const error: ProblemaGrafica = { codigo: 'limite_superado', gravedad: 'error', ruta: 'animation', detalle: 'more than 1000 layers' };
    const stub = stubGraphics(() => [error]);
    const seen: unknown[] = [];
    TestBed.configureTestingModule({ providers: [{ provide: EngineLoaderService, useValue: stub.loader }] });
    fixture = TestBed.createComponent(GraphicPreviewComponent);
    fixture.componentInstance.problems.subscribe(problems => seen.push(problems));
    Object.entries(of('graphic_item')).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
    element = fixture.nativeElement;
    fixture.detectChanges();
    await settle();
    expect(element.textContent).toContain('This graphic cannot be shown.');
    expect(element.textContent).not.toContain('layers');
    expect(element.querySelector('canvas')!.hidden).toBe(true);
    expect(seen).toEqual([[error]]);
  });

  it('is shown with a notice that is not an error, and when it cannot be resolved it says so', async () => {
    const stub = stubGraphics(() => [{ codigo: 'sobresale', gravedad: 'aviso', ruta: '', detalle: '' }]);
    await render(of('graphic_item'), stub.loader);
    expect(element.querySelector('.graphic-failed')).toBeNull();
    fixture.componentRef.setInput('body', { animation: [{ inner_template: 'missing' }] });
    fixture.detectChanges();
    await settle();
    expect(element.querySelector('.graphic-failed')).not.toBeNull();
    expect(stub.previews[0].destroyed).toBe(true);
    // and it is drawn again once it can be
    fixture.componentRef.setInput('body', of('graphic_item').body);
    fixture.detectChanges();
    await settle();
    expect(element.querySelector('.graphic-failed')).toBeNull();
    expect(stub.previews).toHaveLength(2);
  });

  it('shows the situation chosen, among those it draws differently (Head that eats)', async () => {
    const stub = stubGraphics();
    await render(of('graphic_snake_head'), stub.loader);
    expect(options('graphic_action')).toEqual(['moving', 'eating']);
    expect(options('graphic_direction')).toEqual(['right', 'down', 'left', 'up']);
    expect(options('graphic_state')).toContain('dead');
    choose('graphic_action', 'eating');
    choose('graphic_direction', 'up');
    expect(stub.previews).toHaveLength(1);
    expect(stub.previews[0].options).toMatchObject({ accion: 'eating', direccion: 'up', estado: 'normal' });
  });

  it('has no selectors when nothing changes, nor for an item (Head without variants)', async () => {
    const stub = stubGraphics();
    await render({ kind: 'graphic_snake_head', body: { animation: [{ circle: { size: 90 } }] } }, stub.loader);
    expect(element.querySelector('select')).toBeNull();
    expect(stub.previews[0].options).not.toHaveProperty('estado');
  });

  it('says so when it reads the map and has only sample values (In My Templates)', async () => {
    const stub = stubGraphics();
    await render(of('graphic_wall'), stub.loader);
    expect(element.textContent).toContain('It changes with the map');
    const green = { map_base_color: { red: 0, green: 200, blue: 0 } };
    fixture.componentRef.setInput('variables', green);
    fixture.detectChanges();
    expect(element.textContent).not.toContain('It changes with the map');
    expect(stub.previews[0].options.variables).toEqual(green);
  });

  it('has a grid of the cells it is drawn in behind it, but not in a list (Size of the element)', async () => {
    const stub = stubGraphics();
    await render(of('graphic_item'), stub.loader);
    const canvas = element.querySelector('canvas')!;
    expect(stub.previews[0].options).toMatchObject({ celdas: 3, pxCelda: 72 });
    expect(canvas.classList).toContain('graphic-grid');
    expect(canvas.style.backgroundSize).toBe('72px 72px');
    fixture.componentRef.setInput('compact', true);
    fixture.detectChanges();
    expect(canvas.classList).not.toContain('graphic-grid');
    expect(stub.previews[0].options).toMatchObject({ celdas: 1, pxCelda: 40 });
  });

  it('is destroyed with its page (Leaving a page with previews)', async () => {
    const stub = stubGraphics();
    await render(of('graphic_effect'), stub.loader);
    expect(stub.previews[0].options.celdas).toBe(11);
    fixture.destroy();
    expect(stub.previews[0].destroyed).toBe(true);
  });

  it('draws nothing when its page is left before the engine loads', async () => {
    const stub = stubGraphics();
    let loaded: (tools: unknown) => void = () => undefined;
    await render(of('graphic_item'), { loadGraphicsTools: () => new Promise(resolve => { loaded = resolve; }) });
    fixture.destroy();
    loaded(stub.tools);
    await new Promise(resolve => setTimeout(resolve));
    expect(stub.previews).toHaveLength(0);
  });

  it('says that graphics cannot be shown with an older engine or none (Older engine)', async () => {
    await render(of('graphic_item'), noGraphics);
    expect(element.textContent).toContain('need game engine 1.8.0 or later');
    expect(element.querySelector('canvas')!.hidden).toBe(true);
  });
});
