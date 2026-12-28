import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { testImports, testProviders } from '../../../testing/test-setup';
import { environment } from '../../../environments/environment';
import { sampleGraphic, stubGraphics } from '../../../testing/graphics';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { LibraryNewsService } from '../../services/library-news.service';
import { MyTemplatesComponent } from './my-templates.component';

describe('MyTemplatesComponent (spec: user-templates)', () => {
  let stub: ReturnType<typeof stubGraphics>;
  beforeEach(() => { stub = stubGraphics(); });
  afterEach(() => vi.unstubAllGlobals());

  function render() {
    TestBed.configureTestingModule({ imports: [MyTemplatesComponent, ...testImports], providers: [...testProviders, { provide: EngineLoaderService, useValue: stub.loader }] });
    const fixture = TestBed.createComponent(MyTemplatesComponent);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement, http: TestBed.inject(HttpTestingController) };
  }
  const template = (name: string, enabled = true) => ({
    _id: name, name, description: '', enabled, template_type: 'fruit_item', modification_date: '2026-12-19T10:00:00Z'
  });

  it('hides the disabled templates until asked, and then marks them (Opening My Templates, Showing the disabled ones)', () => {
    const { fixture, element, http } = render();
    http.expectOne(`${environment.baseUrl}/user-templates`).flush([template('a'), template('b', false), template('c')]);
    fixture.detectChanges();
    const names = () => Array.from(element.querySelectorAll('.template-row a'), link => link.textContent);
    const hide = element.querySelector<HTMLInputElement>('#hideDisabled')!;
    expect(hide.checked).toBe(true);
    expect(names()).toEqual(['a', 'c']);
    hide.click();
    fixture.detectChanges();

    const rows = Array.from(element.querySelectorAll('.template-row'), row => row.textContent!.replace(/\s+/g, ' '));
    expect(rows.length).toBe(3);
    expect(rows[1]).toContain('Disabled');
    expect(rows[0]).toContain('Fruit template');
    expect(rows[0]).toContain('Enabled');
    expect(element.querySelector('a[href="/templates/mine/a"]')).not.toBeNull();
  });

  it('asks for the type and opens the new template (Creating a template)', () => {
    const { fixture, element } = render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    element.querySelector<HTMLButtonElement>('#createTemplate')!.click();
    fixture.detectChanges();

    const choices = Array.from(element.querySelectorAll('.type-choice .btn-outline-primary'), b => b.textContent!.trim());
    expect(choices).toEqual(['Fruit template', 'Failure Strategy List']);
    element.querySelector<HTMLButtonElement>('#create_fail_strategy_list')!.click();
    expect(navigate).toHaveBeenCalledWith(['/templates/mine/new'], { queryParams: { type: 'fail_strategy_list' } });
  });

  describe('filter and order', () => {
    function list() {
      const { fixture, element, http } = render();
      const dated = (name: string, day: string, template_type = 'fruit_item') => ({ ...template(name), template_type, modification_date: `2026-12-${day}T10:00:00Z` });
      http.expectOne(`${environment.baseUrl}/user-templates`)
        .flush([dated('Wall 10', '05', 'graphic_wall'), dated('banana', '20'), dated('Wall 2', '20', 'graphic_wall'), dated('Apple', '10')]);
      fixture.detectChanges();
      const select = (id: string, value: string) => {
        const control = element.querySelector<HTMLSelectElement>('#' + id)!;
        control.value = value;
        control.dispatchEvent(new Event('change'));
        fixture.detectChanges();
      };
      return { element, select, names: () => Array.from(element.querySelectorAll('.template-row a'), link => link.textContent) };
    }

    it('orders by name, and by date when asked (Order of the list)', () => {
      const { select, names } = list();
      expect(names()).toEqual(['Apple', 'banana', 'Wall 2', 'Wall 10']);
      select('sortBy', 'newest');
      expect(names()).toEqual(['banana', 'Wall 2', 'Apple', 'Wall 10']);
      select('sortBy', 'oldest');
      expect(names()).toEqual(['Wall 10', 'Apple', 'banana', 'Wall 2']);
    });

    it('shows only one type, keeping the order (Filtering by type)', () => {
      const { element, select, names } = list();
      select('sortBy', 'oldest');
      select('filterType', 'graphic_wall');
      expect(names()).toEqual(['Wall 10', 'Wall 2']);
      select('filterType', 'graphic_enemy');
      expect(names()).toEqual([]);
      expect(element.querySelector('.no-matches')).not.toBeNull();
      select('filterType', '');
      expect(names()).toHaveLength(4);
    });
  });

  describe('previews', () => {
    async function listed(inView: boolean, fails = false) {
      vi.stubGlobal('IntersectionObserver', class {
        constructor(private readonly seen: (entries: { isIntersecting: boolean }[]) => void) {}
        observe() { this.seen([{ isIntersecting: inView }]); }
        disconnect() { /* nothing */ }
      });
      const { fixture, element, http } = render();
      http.expectOne(`${environment.baseUrl}/user-templates`).flush([template('Fruit'), { ...template('Gem'), template_type: 'graphic_item' }]);
      const bodies = http.expectOne(request => request.params.get('ids') === 'Gem');
      if (fails) {
        bodies.flush(null, { status: 500, statusText: 'Error' });
      } else {
        bodies.flush([{ ...template('Gem'), ...sampleGraphic('graphic_item'), _id: 'Gem', name: 'Gem' }]);
      }
      for (let i = 0; i < 3; i++) {
        fixture.detectChanges();
        await new Promise(resolve => setTimeout(resolve));
      }
      fixture.detectChanges();
      return Array.from(element.querySelectorAll('.template-row'), row => row.querySelector('canvas') !== null);
    }

    it('draws the graphics, and nothing for the other types (Preview of a graphic)', async () => {
      expect(await listed(true)).toEqual([false, true]);
      expect(stub.previews).toHaveLength(1);
    });

    it('draws only the rows in view', async () => {
      expect(await listed(false)).toEqual([false, false]);
    });

    it('lists the templates without previews when their content cannot be loaded', async () => {
      expect(await listed(true, true)).toEqual([false, false]);
    });
  });

  it('clears its badge up to the newest template listed (Saved from Unused graphics)', () => {
    const { http } = render();
    const read = vi.spyOn(TestBed.inject(LibraryNewsService), 'read').mockResolvedValue();
    http.expectOne(`${environment.baseUrl}/user-templates`).flush([
      { ...template('a'), creation_date: '2026-12-19T10:00:00Z' }, { ...template('b', false), creation_date: '2026-12-20T10:00:00Z' }]);
    expect(read).toHaveBeenCalledExactlyOnceWith('user_templates', ['2026-12-19T10:00:00Z', '2026-12-20T10:00:00Z']);
  });

  it('lists a graphic with its type (Listed with its type)', () => {
    const { fixture, element, http } = render();
    http.expectOne(`${environment.baseUrl}/user-templates`).flush([{ ...template('Bricks'), template_type: 'graphic_wall' }]);
    fixture.detectChanges();
    expect(element.querySelector('.template-row')!.textContent).toContain('Wall graphic');
  });
});
