import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { testImports, testProviders } from '../../../testing/test-setup';
import { environment } from '../../../environments/environment';
import { MyTemplatesComponent } from './my-templates.component';

describe('MyTemplatesComponent (spec: user-templates)', () => {
  function render() {
    TestBed.configureTestingModule({ imports: [MyTemplatesComponent, ...testImports], providers: [...testProviders] });
    const fixture = TestBed.createComponent(MyTemplatesComponent);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement, http: TestBed.inject(HttpTestingController) };
  }
  const template = (name: string, enabled = true) => ({
    _id: name, name, description: '', enabled, template_type: 'fruit_item', modification_date: '2026-12-19T10:00:00Z'
  });

  it('lists the templates, marking the disabled one (Opening My Templates)', () => {
    const { fixture, element, http } = render();
    http.expectOne(`${environment.baseUrl}/user-templates`).flush([template('a'), template('b', false), template('c')]);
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

  it('lists a graphic with its type (Listed with its type)', () => {
    const { fixture, element, http } = render();
    http.expectOne(`${environment.baseUrl}/user-templates`).flush([{ ...template('Bricks'), template_type: 'graphic_wall' }]);
    fixture.detectChanges();
    expect(element.querySelector('.template-row')!.textContent).toContain('Wall graphic');
  });
});
