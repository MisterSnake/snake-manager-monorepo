import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { sampleGraphic, stubGraphics } from '../../../testing/graphics';
import { testImports, testProviders } from '../../../testing/test-setup';
import { environment } from '../../../environments/environment';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { TemplateDefinition, TemplateLibrary } from '../../models/templateLibrary';
import { AdventureContext } from '../../variables/adventure-context';
import { applyConversion, planConversion } from '../../variables/template-conversion';
import { SectionContext } from '../section-parameters/section-context';
import { TemplateLibraryComponent } from './template-library.component';

const url = `${environment.baseUrl}/user-templates`;
const head = sampleGraphic('graphic_snake_head');
const gem = sampleGraphic('graphic_item');

/** A graphic as a map or inner template. */
const graphic = (name: string, sample: ReturnType<typeof sampleGraphic>, more = {}) => ({
  template_name: name, _editor: { kind: sample.template_type, description: sample.description, parameters: sample.parameter_info },
  template_value: sample.template, ...more
});
const dragon = graphic('Dragon', head, { inner_templates: head.inner_templates });

describe('Graphics in the template library (spec: graphic-templates)', () => {
  let fixture: ComponentFixture<TemplateLibraryComponent>;
  let element: HTMLElement;
  let stub: ReturnType<typeof stubGraphics>;
  let library: TemplateLibrary;

  async function render(value: unknown[], inAdventure = true, container: TemplateDefinition | null = null) {
    stub = stubGraphics();
    TestBed.configureTestingModule({
      imports: [...testImports],
      providers: [...testProviders, ...(inAdventure ? [AdventureContext] : []), SectionContext, { provide: EngineLoaderService, useValue: stub.loader }]
    });
    library = container?.inner ?? TemplateLibrary.from(value);
    fixture = TestBed.createComponent(TemplateLibraryComponent);
    element = fixture.nativeElement;
    fixture.componentRef.setInput('library', library);
    fixture.componentRef.setInput('key', 't');
    fixture.componentRef.setInput('container', container);
    fixture.detectChanges();
    await settle();
  }
  async function settle() {
    for (let i = 0; i < 2; i++) {
      await new Promise(resolve => setTimeout(resolve));
      fixture.detectChanges();
    }
  }
  const click = (id: string) => {
    element.querySelector<HTMLButtonElement>('#' + id)!.click();
    fixture.detectChanges();
  };

  it('does not offer them when adding a template (Adding a template by hand)', async () => {
    await render([]);
    const kinds = Array.from(element.querySelectorAll<HTMLOptionElement>('#t_newKind option'), option => option.value);
    expect(kinds).toContain('fruit_item');
    expect(kinds.filter(kind => kind.startsWith('graphic'))).toEqual([]);
  });

  it('shows the name, description, preview and parameters, and nothing of its content (Opening a graphic in the library)', async () => {
    await render([dragon]);
    click('t_0_toggle');
    expect(element.querySelector<HTMLInputElement>('#t_0_name')!.value).toBe('Dragon');
    expect(element.querySelector('.template-kind')!.textContent).toBe('Snake head graphic');
    expect(element.querySelector<HTMLTextAreaElement>('#t_0_description')!.value).toBe(head.description);
    expect(Array.from(element.querySelectorAll('.graphic-parameter label'), label => label.textContent)).toEqual(['Skin color', 'Eye size']);
    expect(stub.previews).toHaveLength(1);
    expect(stub.previews[0].definition['animation']).toHaveLength(6);
    expect(element.querySelector('app-template-body, app-template-library, .inner-templates, .inner-count, .parameters-title, #t_0_pickParam, pre')).toBeNull();
    expect(element.innerHTML).not.toMatch(/animation|template_value|template_parameter/);
  });

  it('saves a new description, and trying a value saves nothing (Another colour)', async () => {
    await render([dragon]);
    const changes = vi.fn();
    fixture.componentInstance.changed.subscribe(changes);
    const color = element.querySelector<HTMLInputElement>('[data-name="skin"] input')!;
    color.value = '#0000ff';
    color.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(changes).not.toHaveBeenCalled();
    expect(library.getSnakeParams()).toEqual([dragon]);

    const description = element.querySelector<HTMLTextAreaElement>('#t_0_description')!;
    description.value = 'Breathes fire';
    description.dispatchEvent(new Event('change'));
    expect(changes).toHaveBeenCalledOnce();
    expect(library.getSnakeParams()).toEqual([{ ...dragon, _editor: { ...dragon._editor, description: 'Breathes fire' } }]);
  });

  it('shows an inner graphic the same way, drawn with its siblings, and its parts without content (Graphic inside a Fruit template)', async () => {
    await render([{
      template_name: 'gold', _editor: { kind: 'fruit_item' }, template_value: { graphic: { inner_template: 'Dragon' } },
      inner_templates: [graphic('Dragon', head), ...head.inner_templates]
    }]);
    expect(element.querySelector<HTMLTextAreaElement>('#t_0_inner_0_description')!.value).toBe(head.description);
    expect(stub.previews).toHaveLength(1);
    expect(stub.previews[0].definition['animation']).toHaveLength(6);
    expect(element.querySelector('#t_0_inner_0_pickParam')).toBeNull();
    const part = element.querySelector('[data-name="eye"]')!;
    expect(part.textContent).toContain('A part of a graphic');
    expect(part.querySelector('app-template-body, [id$="_promote_map"]')).toBeNull();
    // neither can be added by hand
    const kinds = Array.from(element.querySelectorAll<HTMLOptionElement>('#t_0_inner_newKind option'), option => option.value);
    expect(kinds.filter(kind => kind.startsWith('graphic'))).toEqual([]);
  });

  it('is converted into a user template with its description, parameters and inner templates (Converting a snake head)', async () => {
    const configuration = { custom_maps: [{ general: { define_templates: [dragon], appearance: { graphic_defaults: { snake: { head: { template: 'Dragon' } } } } } }] };
    await render([dragon]);
    TestBed.inject(AdventureContext).update(configuration);
    TestBed.inject(SectionContext).place.set({ mapIndex: 0, device: 'general' });
    const http = TestBed.inject(HttpTestingController);
    click('t_0_convert');
    http.expectOne(url).flush([]);
    await settle();
    click('t_0_convertConfirm');
    await settle();
    const request = http.expectOne({ method: 'POST', url });
    expect(request.request.body).toEqual({ ...head, name: 'Dragon' });
    expect(applyConversion(configuration, [{ name: 'Dragon', mapIndex: 0, device: 'general', id: 'u1' }])).toEqual({
      custom_maps: [{ general: { appearance: { graphic_defaults: { snake: { head: { user_template: 'u1' } } } } } }]
    });
  });

  it('keeps the formulas of its colours when it is converted', async () => {
    const wall = JSON.parse(JSON.stringify(sampleGraphic('graphic_wall')).replaceAll('"{{cell_generated_color}}"', '{"darken":{"color":"{{cell_generated_color}}","quantity":20}}')) as ReturnType<typeof sampleGraphic>;
    const stone = { template_name: 'Stone', _editor: { kind: 'graphic_wall', description: wall.description, parameters: wall.parameter_info }, template_value: wall.template };
    await render([stone]);
    TestBed.inject(AdventureContext).update({ custom_maps: [{ general: { define_templates: [stone] } }] });
    TestBed.inject(SectionContext).place.set({ mapIndex: 0, device: 'general' });
    const http = TestBed.inject(HttpTestingController);
    click('t_0_convert');
    http.expectOne(url).flush([]);
    await settle();
    click('t_0_convertConfirm');
    await settle();
    expect(JSON.stringify(wall.template)).toContain('darken');
    expect(http.expectOne({ method: 'POST', url }).request.body).toMatchObject({ template: wall.template, parameter_info: wall.parameter_info });
  });

  it('keeps its description and parameters when another template brings it along', () => {
    const configuration = { custom_maps: [{ general: { define_templates: [
      { template_name: 'gold', _editor: { kind: 'fruit_item' }, template_value: { graphic: { template: 'gem' } } }, graphic('gem', gem)
    ] } }] };
    const { template } = planConversion(configuration, { name: 'gold', mapIndex: 0, device: 'general' }, 'Gold', []);
    expect(template?.inner_templates).toEqual([graphic('gem', gem)]);
    expect(template).not.toHaveProperty('parameter_info');
  });

  const fruit = () => TemplateDefinition.fromConfiguration({
    template_name: 'gold', _editor: { kind: 'fruit_item' }, template_value: {}, inner_templates: [graphic('Dragon', head), ...head.inner_templates]
  });

  it('is promoted from a user template to another one, with the parts it uses', async () => {
    await render([], false, fruit());
    const http = TestBed.inject(HttpTestingController);
    click('t_0_promote_user');
    click('t_0_promoteConfirm');
    http.expectOne(url).flush([]);
    await settle();
    expect(http.expectOne({ method: 'POST', url }).request.body).toEqual({ ...head, name: 'Dragon' });
  });

  it('is promoted to a map template inside an adventure, with its description and parameters', async () => {
    await render([fruit().getSnakeParams()]);
    click('t_0_inner_0_promote_map');
    click('t_0_inner_0_promoteConfirm');
    expect((library.getSnakeParams() as unknown[])[1]).toEqual(dragon);
  });
});
