import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { sampleGraphic, stubGraphics } from '../../../testing/graphics';
import { testProviders } from '../../../testing/test-setup';
import { ToastrModule } from 'ngx-toastr';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { AdventureContext } from '../../variables/adventure-context';
import { SectionContext } from '../section-parameters/section-context';
import { GraphicViewComponent } from './graphic-view.component';

describe('GraphicViewComponent (spec: graphic-templates)', () => {
  let fixture: ComponentFixture<GraphicViewComponent>;
  let element: HTMLElement;
  let stub: ReturnType<typeof stubGraphics>;

  async function render(type: string, providers: unknown[] = [], changes: object = {}) {
    stub = stubGraphics();
    TestBed.configureTestingModule({
      imports: [ToastrModule.forRoot()],
      providers: [...testProviders, { provide: EngineLoaderService, useValue: stub.loader }, ...providers as []]
    });
    fixture = TestBed.createComponent(GraphicViewComponent);
    element = fixture.nativeElement;
    const sample = { ...sampleGraphic(type), ...changes };
    set({ kind: type, body: sample.template, inner: sample.inner_templates, info: sample.parameter_info });
    await settle();
  }
  function set(inputs: Record<string, unknown>) {
    Object.entries(inputs).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
    fixture.detectChanges();
  }
  async function settle() {
    for (let i = 0; i < 2; i++) {
      await new Promise(resolve => setTimeout(resolve));
      fixture.detectChanges();
    }
  }
  const control = (name: string) => element.querySelector<HTMLInputElement>(`[data-name="${name}"] input`)!;
  const type = (name: string, value: string, event = 'input') => {
    control(name).value = value;
    control(name).dispatchEvent(new Event(event));
    fixture.detectChanges();
  };
  const frames = () => stub.previews[0].definition['animation'] as Record<string, Record<string, unknown>>[];

  it('shows a colour picker with its label, and the preview takes the colour (Colour parameter, Another colour)', async () => {
    await render('graphic_snake_body');
    expect(element.querySelector('[data-name="skin"] label')!.textContent).toBe('Skin color');
    expect(control('skin').type).toBe('color');
    expect(control('skin').value).toBe('#c85a14');
    type('skin', '#0000ff');
    expect(frames()[0]['sphere']['color']).toEqual({ red: 0, green: 0, blue: 255 });
    // the other parameter keeps its default
    expect(control('stripe').value).toBe('#fad25a');

    // opening it again shows the default colour
    fixture.destroy();
    TestBed.resetTestingModule();
    await render('graphic_snake_body');
    expect(control('skin').value).toBe('#c85a14');
  });

  it('takes a formula for a colour, which the preview follows (Lighter wall, Wall in the map\'s colour)', async () => {
    await render('graphic_wall');
    const main = () => frames()[0]['polygon']['color'];
    const source = element.querySelector<HTMLSelectElement>('[data-name="main"] select')!;
    expect(source.value).toBe('cell');
    expect(element.querySelector('.graphic-sampled')).not.toBeNull();
    element.querySelector<HTMLButtonElement>('[data-name="main"] [id$="_step_add"]')!.click();
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('[data-step="light"]')!.click();
    fixture.detectChanges();
    const amount = element.querySelector<HTMLInputElement>('[data-name="main"] .step input[type=number]')!;
    amount.value = '30';
    amount.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(main()).toEqual({ light: { color: '{{cell_generated_color}}', quantity: 30 } });
    // the template is as it was
    expect(fixture.componentInstance.body()).toEqual(sampleGraphic('graphic_wall').template);
  });

  it('starts from the defaults when another graphic is shown', async () => {
    await render('graphic_item');
    type('size', '50');
    expect(frames()[0]['volume_star']['size']).toBe(50);
    const { template } = sampleGraphic('graphic_item');
    set({ body: template });
    expect(frames()[0]['volume_star']['size']).toBe(75);
  });

  it('keeps a number in its range, with a slider or a number input (Number with a range)', async () => {
    const info = [{ name: 'size', label: 'Size', type: 'number', min: 20, max: 120, step: 5 }, { name: 'gem', label: 'Gem', type: 'color' }];
    await render('graphic_item', [], { parameter_info: info });
    const { type: kind, min, max, step } = control('size');
    expect([kind, min, max, step]).toEqual(['range', '20', '120', '5']);
    expect(control('size').value).toBe('75');

    set({ info: [{ name: 'size', label: 'Size', type: 'number', min: 20 }] });
    expect(control('size').type).toBe('number');
    type('size', '5', 'change');
    expect(control('size').value).toBe('20');
    expect(frames()[0]['volume_star']['size']).toBe(20);
    type('size', '', 'change');
    expect(control('size').value).toBe('20');
  });

  it('draws with the variables of the map and device being edited, again after a save (Colour of the map)', async () => {
    const section = new SectionContext();
    section.place.set({ mapIndex: 1, device: 'mobile' });
    await render('graphic_wall', [AdventureContext, { provide: SectionContext, useValue: section }]);
    const adventure = TestBed.inject(AdventureContext);
    const configuration = { custom_maps: [{}, { general: { base_color: { red: 0, green: 200, blue: 0 } } }] };
    adventure.update(configuration);
    fixture.detectChanges();
    await settle();
    expect(stub.variables).toHaveBeenLastCalledWith(configuration, { mapa: 2, dispositivo: 'mobile' });
    expect(stub.previews[0].options.variables).toEqual({ map_base_color: { red: 0, green: 200, blue: 0 } });
    expect(element.textContent).not.toContain('sample values');

    stub.variables.mockReturnValue({ map_base_color: { red: 9, green: 9, blue: 9 } });
    adventure.update({ custom_maps: [{}, {}] });
    fixture.detectChanges();
    await settle();
    expect(stub.previews).toHaveLength(1);
    expect(stub.previews[0].options.variables).toEqual({ map_base_color: { red: 9, green: 9, blue: 9 } });
  });

  it('uses sample values, and says so, while the variables of the adventure cannot be known', async () => {
    const adventure = { expanded: signal(null), graphicVariables: () => Promise.resolve(null) };
    await render('graphic_wall', [{ provide: AdventureContext, useValue: adventure }]);
    expect(element.textContent).toContain('sample values');
  });
});
