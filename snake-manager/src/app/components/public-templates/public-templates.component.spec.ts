import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { testImports, testProviders } from '../../../testing/test-setup';
import { environment } from '../../../environments/environment';
import { PublicTemplate } from '../../models/publicTemplate';
import { PublicTemplatesComponent } from './public-templates.component';

const url = `${environment.baseUrl}/public-templates`;
const item: PublicTemplate = {
  _id: 'p2', template_name: 'Golden fruit', description: 'shiny', template_type: 'fruit_item', template_version: 2,
  creator_name: 'Ana', publication_date: '2026-12-20T00:00:00Z', state: 'available', parameters: [], mine: false
};

describe('PublicTemplatesComponent (spec: public-templates)', () => {
  function render() {
    TestBed.configureTestingModule({ imports: [PublicTemplatesComponent, ...testImports], providers: [...testProviders] });
    const fixture = TestBed.createComponent(PublicTemplatesComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    const respond = (items: PublicTemplate[]) => {
      const request = http.expectOne(r => r.url === url);
      request.flush({ items, page: 1, limit: 20, total: items.length, totalPages: 1 });
      fixture.detectChanges();
      return request.request.params;
    };
    const set = (selector: string, value: string | boolean) => {
      const input = element.querySelector<HTMLInputElement>(selector)!;
      if (typeof value === 'boolean') {
        input.checked = value;
      } else {
        input.value = value;
      }
      input.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };
    return { element, respond, set };
  }

  it('lists the latest versions, each linking to its detail (Latest only)', () => {
    const { element, respond } = render();
    expect(respond([item]).get('latest')).toBe('true');
    const row = element.querySelector('.public-row')!.textContent!.replace(/\s+/g, ' ');
    expect(row).toContain('Golden fruit');
    expect(row).toContain('Ana');
    expect(row).toContain('Fruit template');
    expect(element.querySelector('a[href="/templates/public/p2"]')).not.toBeNull();
  });

  it('filters by creator, "Created by Me", type and version', () => {
    const { element, respond, set } = render();
    respond([item]);
    set('#filterCreator', 'ana');
    expect(respond([item]).get('creator')).toBe('ana');
    set('#filterMine', true);
    let params = respond([]);
    expect(params.get('mine')).toBe('true');
    expect(params.has('creator')).toBe(false);
    expect(element.textContent).toContain('No public template matches.');
    set('#filterType', 'fail_strategy_list');
    expect(respond([]).get('type')).toBe('fail_strategy_list');
    set('#filterVersion', '3');
    params = respond([]);
    expect(params.get('version')).toBe('3');
    expect(params.has('latest')).toBe(false);
    set('#filterVersion', '');
    expect(respond([]).get('latest')).toBe('true');
  });
});
