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

  it("starts with the user's own latest versions, each linking to its detail (Latest only)", () => {
    const { element, respond } = render();
    const first = respond([item]);
    expect(first.get('latest')).toBe('true');
    expect(first.get('mine')).toBe('true');
    expect(element.querySelector<HTMLInputElement>('#filterMine')!.checked).toBe(true);
    expect(element.querySelector<HTMLInputElement>('#filterCreator')!.disabled).toBe(true);
    const row = element.querySelector('.public-row')!.textContent!.replace(/\s+/g, ' ');
    expect(row).toContain('Golden fruit');
    expect(row).toContain('Ana');
    expect(row).toContain('Fruit template');
    expect(element.querySelector('a[href="/templates/public/p2"]')).not.toBeNull();
  });

  it("offers disabled templates only with \"Created by Me\", unchecked at first", () => {
    const { element, respond, set } = render();
    expect(respond([item]).has('disabled')).toBe(false);
    const box = () => element.querySelector<HTMLInputElement>('#filterDisabled')!;
    expect([box().checked, box().disabled]).toEqual([false, false]);
    set('#filterDisabled', true);
    expect(respond([{ ...item, state: 'disabled', mine: true }]).get('disabled')).toBe('true');
    expect(element.querySelector('.public-row .badge')!.textContent).toContain('Disabled');
    set('#filterMine', false);
    expect(respond([item]).has('disabled')).toBe(false);
    expect([box().checked, box().disabled]).toEqual([false, true]);
  });

  it('filters by creator, "Created by Me", type and version', () => {
    const { element, respond, set } = render();
    respond([item]);
    set('#filterMine', false);
    expect(respond([item]).has('mine')).toBe(false);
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

  it('has a preview in the rows of graphics only, and filters by their types', () => {
    vi.stubGlobal('IntersectionObserver', class { observe() { /* never seen */ } disconnect() { /* nothing */ } });
    const { element, respond, set } = render();
    respond([item, { ...item, _id: 'p3', template_type: 'graphic_wall' }]);
    const rows = Array.from(element.querySelectorAll('.public-row'), row => row.querySelector('app-public-graphic') !== null);
    expect(rows).toEqual([false, true]);
    set('#filterType', 'graphic_wall');
    expect(respond([]).get('type')).toBe('graphic_wall');
    vi.unstubAllGlobals();
  });
});
