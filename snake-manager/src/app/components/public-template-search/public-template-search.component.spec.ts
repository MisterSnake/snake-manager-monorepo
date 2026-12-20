import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { testImports, testProviders } from '../../../testing/test-setup';
import { environment } from '../../../environments/environment';
import { KnownPublicTemplate, PublicTemplate } from '../../models/publicTemplate';
import { TemplateUse } from '../../models/templateUse';
import { PublicTemplateService } from '../../services/public-template.service';
import { TemplateOption, publicTemplateOptions } from '../../variables/template-registry';
import { SectionContext } from '../section-parameters/section-context';
import { TemplateUseEditorComponent } from '../template-use-editor/template-use-editor.component';

const url = `${environment.baseUrl}/public-templates`;
const template = (id: string, version: number, state: PublicTemplate['state'] = 'available'): PublicTemplate => ({
  _id: id, template_name: 'Awesome Template', description: `about ${id}`, template_type: 'fail_strategy_list',
  template_version: version, creator_name: 'Creator name', publication_date: '2026-12-20T00:00:00Z', state,
  parameters: [{ name: 'tries', optional: false, default_value: 3 }], mine: false
});

describe('Picking a public template (spec: template-references)', () => {
  const known = new Map<string, KnownPublicTemplate>(
    [['p1', template('p1', 1)], ['off', template('off', 2, 'disabled')], ['p9', template('p9', 9)],
      ['gone', { _id: 'gone', state: 'removed', template_name: 'Gone', creator_name: '', template_version: null }]]);
  const local: TemplateOption = { name: 'local', kind: 'fail_strategy_list', parameters: [], perDevice: false };

  it('offers a disabled one only where it is used, and a removed one never', () => {
    const names = (used: string[], picked: string[]) => publicTemplateOptions(known, new Set(used), picked).map(option => option.name);
    expect(names(['off', 'gone'], [])).toEqual(['off']);
    expect(names([], ['off', 'gone', 'p1'])).toEqual(['p1']);
  });

  it('lists the ones in use first, and searches by creator with details (Quick pick of a template in use, Searching)', () => {
    TestBed.configureTestingModule({ imports: [TemplateUseEditorComponent, ...testImports], providers: [...testProviders, SectionContext] });
    TestBed.inject(PublicTemplateService).keep(known.get('p1')!);
    const fixture = TestBed.createComponent(TemplateUseEditorComponent);
    const use = TemplateUse.fromConfiguration({ public_template: 'p1' })!;
    fixture.componentRef.setInput('use', use);
    fixture.componentRef.setInput('options', [...publicTemplateOptions(known, new Set(['p1']), []), local]);
    fixture.componentRef.setInput('key', 'k');
    fixture.componentRef.setInput('kind', 'fail_strategy_list');
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);

    const select = element.querySelector<HTMLSelectElement>('#k_template')!;
    expect(Array.from(select.options, option => option.textContent!.trim())).toEqual(['Awesome Template v1 by Creator name', 'local']);
    expect(select.querySelector('optgroup')!.label).toBe('Public templates');

    element.querySelector<HTMLButtonElement>('#k_publicSearch')!.click();
    http.expectOne(`${url}?type=fail_strategy_list`).flush({ items: [], page: 1, limit: 20, total: 0, totalPages: 0 });
    fixture.detectChanges();
    element.querySelector<HTMLInputElement>('#k_publicCreator')!.value = 'Creator name';
    element.querySelector<HTMLButtonElement>('#k_publicFind')!.click();
    const request = http.expectOne(r => r.url === url);
    expect(request.request.params.get('creator')).toBe('Creator name');
    expect(request.request.params.get('type')).toBe('fail_strategy_list');
    request.flush({ items: [template('p9', 9)], page: 1, limit: 20, total: 1, totalPages: 1 });
    fixture.detectChanges();

    element.querySelector<HTMLButtonElement>('.public-inspect')!.click();
    fixture.detectChanges();
    expect(element.querySelector('.public-details')!.textContent).toContain('about p9');
    expect(element.querySelector('.public-details')!.textContent).toContain('tries');

    element.querySelector<HTMLButtonElement>('.public-use')!.click();
    fixture.detectChanges();
    expect(use.getSnakeParams()).toEqual({ public_template: 'p9' });
    expect(TestBed.inject(SectionContext).pickedPublic()).toEqual(['p9']);
  });
});
