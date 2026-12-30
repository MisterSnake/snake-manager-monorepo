import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { testImports, testProviders } from '../../../testing/test-setup';
import { environment } from '../../../environments/environment';
import { PublicTemplate } from '../../models/publicTemplate';
import { PublicTemplateDetailComponent } from './public-template-detail.component';
import { sampleGraphic } from '../../../testing/graphics';

const url = `${environment.baseUrl}/public-templates/p1`;
const template: PublicTemplate = {
  _id: 'p1', template_name: 'Golden fruit', description: 'shiny', template_type: 'fruit_item', template_version: 2,
  creator_name: 'Ana', publication_date: '2026-12-20T00:00:00Z', state: 'available', mine: false,
  parameters: [{ name: 'score', optional: false, default_value: 10 }, { name: 'col', optional: false }]
};

describe('PublicTemplateDetailComponent (spec: public-templates)', () => {
  function render() {
    TestBed.configureTestingModule({
      imports: [PublicTemplateDetailComponent, ...testImports],
      providers: [...testProviders, { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'p1' })) } }]
    });
    const fixture = TestBed.createComponent(PublicTemplateDetailComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    const respond = (body: object, options?: { status: number; statusText: string }, at = url) => {
      const request = http.expectOne(at);
      request.flush(body, options);
      fixture.detectChanges();
      return request.request;
    };
    return { element, respond };
  }

  it('shows the fields and parameters, and no body (Opening a detail)', () => {
    const { element, respond } = render();
    respond(template);
    const text = element.textContent!.replace(/\s+/g, '');
    for (const shown of ['Goldenfruit', 'shiny', 'Ana', 'Fruittemplate', 'Version2', 'score10', 'colrequired']) {
      expect(text).toContain(shown);
    }
    expect(element.querySelector('textarea, app-template-definition-editor, app-json-viewer')).toBeNull();
  });

  it('lists the names and types of its inner templates, and none of their bodies (Opening a detail)', () => {
    const { element, respond } = render();
    respond({ ...template, inner_templates: [{ template_name: 'bonus', kind: 'fruit_item' }, { template_name: 'safe', kind: 'fail_strategy_list' }] });
    const items = Array.from(element.querySelectorAll('.inner-templates li'), li => li.textContent!.replace(/\s+/g, ' ').trim());
    expect(items).toEqual(['bonus Item', 'safe Failure strategy list']);
  });

  it("offers no state action on another creator's template (Another creator's template)", () => {
    const { element, respond } = render();
    respond(template);
    expect(element.querySelectorAll('button').length).toBe(0);
  });

  it('lets the creator disable it and make it available again', () => {
    const { element, respond } = render();
    respond({ ...template, mine: true });
    element.querySelector<HTMLButtonElement>('#disablePublic')!.click();
    expect(respond({ ...template, mine: true, state: 'disabled' }, undefined, `${url}/state`).body).toEqual({ state: 'disabled' });
    expect(element.querySelector('#enablePublic')).not.toBeNull();
  });

  it('says that a removed template was removed', () => {
    const { element, respond } = render();
    respond({ message: 'The public template "Golden fruit" by Ana (version 2) has been removed' }, { status: 410, statusText: 'Gone' });
    expect(element.querySelector('.alert-danger')!.textContent).toContain('has been removed');
  });

  it('shows the preview and controls of a graphic, and never its JSON (Trying before using)', () => {
    const { element, respond } = render();
    const wall = sampleGraphic('graphic_wall');
    respond({ ...template, template_type: 'graphic_wall', parameters: [{ name: 'light', optional: false, default_value: { red: 1 } }],
      inner_templates: [{ template_name: 'eye', kind: 'graphic_frame' }] });
    respond({ template: wall.template, inner_templates: [], parameter_info: wall.parameter_info }, undefined, `${url}/graphic`);
    expect(Array.from(element.querySelectorAll('.graphic-parameter > label'), label => label.textContent)).toEqual(['Main color', 'Lightness of the inside']);
    expect(element.querySelector('app-public-template-parameters, .inner-templates')).toBeNull();
    expect(element.innerHTML).not.toMatch(/animation|default_value|"red"/);
  });
});
