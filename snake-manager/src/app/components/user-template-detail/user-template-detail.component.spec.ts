import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { testImports, testProviders } from '../../../testing/test-setup';
import { environment } from '../../../environments/environment';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { UserTemplate } from '../../models/userTemplate';
import { UserTemplateDetailComponent } from './user-template-detail.component';
import { sampleGraphic, stubGraphics } from '../../../testing/graphics';

const url = `${environment.baseUrl}/user-templates`;

const stored: UserTemplate = {
  _id: 't1', name: 'Golden', description: 'old', enabled: true, template_type: 'fruit_item',
  template: { on_eat: { add_score: 10 } }, creation_date: '', modification_date: ''
};

describe('UserTemplateDetailComponent (spec: user-templates)', () => {
  let fixture: ComponentFixture<UserTemplateDetailComponent>;
  let element: HTMLElement;
  let http: HttpTestingController;

  function render(params: Record<string, string>, query: Record<string, string> = {},
    loader: object = { loadConfigurationTools: () => Promise.resolve(null) }) {
    TestBed.configureTestingModule({
      imports: [UserTemplateDetailComponent, ...testImports],
      providers: [
        ...testProviders,
        { provide: EngineLoaderService, useValue: loader },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap(params)), queryParamMap: of(convertToParamMap(query)) } },
      ]
    });
    fixture = TestBed.createComponent(UserTemplateDetailComponent);
    element = fixture.nativeElement;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  }

  function open(template: UserTemplate = stored) {
    render({ id: 't1' });
    http.expectOne(`${url}/t1`).flush(template);
    http.expectOne(url).flush([]);
    fixture.detectChanges();
  }

  function type(selector: string, value: string) {
    const input = element.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  const button = (id: string) => element.querySelector<HTMLButtonElement>('#' + id)!;
  const scoreInput = '#userTemplate_item_add_score';

  it('saves an edited body (Edit and save)', () => {
    open();
    expect(button('saveTemplate').disabled).toBe(true);
    expect(fixture.componentInstance.canLeave()).toBe(true);
    type(scoreInput, '25');

    const confirmed = vi.spyOn(window, 'confirm').mockReturnValue(false);
    expect(fixture.componentInstance.canLeave()).toBe(false);
    confirmed.mockRestore();

    button('saveTemplate').click();
    const request = http.expectOne(`${url}/t1`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ name: 'Golden', description: 'old', template: { on_eat: { add_score: 25 } }, inner_templates: [] });
    request.flush({ ...stored, template: request.request.body.template });
    fixture.detectChanges();
    expect(fixture.componentInstance.canLeave()).toBe(true);
  });

  it('shows its inner templates collapsed with their count, and saves one added with the body (User template with an inner template)', () => {
    const bonus = { template_name: 'bonus', _editor: { kind: 'fruit_item' }, template_value: { on_eat: { add_score: 5 } } };
    open({ ...stored, template: { on_eat: { add_score: 10 } }, inner_templates: [bonus] });
    expect(element.querySelector('#userTemplate_innerList')!.hasAttribute('hidden')).toBe(false);
    button('userTemplate_innerToggle').click();
    fixture.detectChanges();
    expect(element.querySelector('.inner-count')!.textContent).toContain('1 template');
    button('userTemplate_innerToggle').click();
    fixture.detectChanges();

    element.querySelector<HTMLInputElement>('#userTemplate_inner_newName')!.value = 'extra';
    element.querySelector<HTMLSelectElement>('#userTemplate_inner_newKind')!.value = 'condition';
    button('userTemplate_inner_add').click();
    fixture.detectChanges();
    expect(button('saveTemplate').disabled).toBe(false);
    button('saveTemplate').click();
    const request = http.expectOne(`${url}/t1`);
    expect(request.request.body.template).toEqual({ on_eat: { add_score: 10 } });
    expect(request.request.body.inner_templates.map((entry: { template_name: string }) => entry.template_name)).toEqual(['bonus', 'extra']);
  });

  it('does not save while an inner template name repeats another (Repeated inner name)', () => {
    open();
    for (const name of ['bonus', 'bonus']) {
      element.querySelector<HTMLInputElement>('#userTemplate_inner_newName')!.value = name;
      button('userTemplate_inner_add').click();
      fixture.detectChanges();
    }
    expect(element.querySelector('.inner-invalid')).not.toBeNull();
    expect(button('saveTemplate').disabled).toBe(true);
  });

  it('disables and enables, with no delete action (Disabling, No delete action)', () => {
    open();
    button('disableTemplate').click();
    const request = http.expectOne(`${url}/t1`);
    expect(request.request.body).toEqual({ enabled: false });
    request.flush({ ...stored, enabled: false });
    fixture.detectChanges();

    expect(button('enableTemplate')).not.toBeNull();
    expect(element.textContent).toContain('Disabled');
    expect(Array.from(element.querySelectorAll('button'), b => b.textContent!.trim()).filter(text => /delete/i.test(text))).toEqual([]);
  });

  it('creates a template with a parameter in its body (Parameter in a body)', () => {
    render({}, { type: 'fruit_item' });
    http.expectOne(url).flush([]);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    type('#templateName', 'Golden');
    type('#userTemplate_item_add_score_mode', 'number');
    type(scoreInput, '10');
    button('userTemplate_pickParam').click();
    fixture.detectChanges();
    element.querySelector<HTMLElement>(scoreInput)!.click();
    fixture.detectChanges();
    element.querySelector<HTMLInputElement>('#userTemplate_pickedName')!.value = 'score';
    button('userTemplate_addPicked').click();
    fixture.detectChanges();

    button('saveTemplate').click();
    const request = http.expectOne(url);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      name: 'Golden', description: '', template_type: 'fruit_item',
      template: { on_eat: { add_score: { template_parameter: 'score', default_value: 10 } } }, inner_templates: []
    });
    request.flush({ ...stored, template: request.request.body.template });
    expect(navigate).toHaveBeenCalledWith(['/templates/mine', 't1'], { replaceUrl: true });
  });

  it('shows the preview and parameters of a graphic, and saves only its name and description (Detail of a graphic)', async () => {
    const wall = sampleGraphic('graphic_wall');
    const stub = stubGraphics();
    render({ id: 't1' }, {}, stub.loader);
    const graphic = { ...stored, ...wall, name: 'Bricks' } as UserTemplate;
    http.expectOne(`${url}/t1`).flush(graphic);
    http.expectOne(url).flush([]);
    for (let i = 0; i < 2; i++) {
      fixture.detectChanges();
      await new Promise(resolve => setTimeout(resolve));
    }
    fixture.detectChanges();
    expect(stub.previews).toHaveLength(1);
    expect(Array.from(element.querySelectorAll('.graphic-parameter > label'), label => label.textContent)).toEqual(['Main color', 'Lightness of the inside']);
    expect(element.textContent).toContain('It changes with the map');
    expect(element.querySelector('app-template-definition-editor, app-template-library, .body-problems')).toBeNull();
    expect(element.innerHTML).not.toMatch(/animation|template_parameter/);

    // trying a value is not a change
    const light = element.querySelector<HTMLInputElement>('[data-name="light"] input')!;
    light.value = '60';
    light.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(button('saveTemplate').disabled).toBe(true);

    type('#templateName', 'Blocks');
    button('saveTemplate').click();
    const request = http.expectOne(`${url}/t1`);
    expect(request.request.body).toEqual({ name: 'Blocks', description: wall.description });
    request.flush({ ...graphic, name: 'Blocks' });
  });
});
