import { ComponentFixture, TestBed } from '@angular/core/testing';
import { testImports, testProviders } from '../../../testing/test-setup';
import { ActionList } from '../../models/action';
import { ActionListComponent } from './action-list.component';

describe('ActionListComponent', () => {
  let fixture: ComponentFixture<ActionListComponent>;
  let el: HTMLElement;
  let list: ActionList;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ActionListComponent, ...testImports],
      providers: testProviders
    }).compileComponents();
  });

  function create(value: unknown = [], defaultRepeat: 'once' | 'always' = 'always') {
    list = ActionList.from(value);
    fixture = TestBed.createComponent(ActionListComponent);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('list', list);
    fixture.componentRef.setInput('key', 'k');
    fixture.componentRef.setInput('defaultRepeat', defaultRepeat);
    fixture.detectChanges();
  }

  const byId = <T extends HTMLElement>(id: string) => el.querySelector<T>('#' + id)!;
  function change(id: string, value: string) {
    const control = byId<HTMLInputElement | HTMLSelectElement>(id);
    control.value = value;
    control.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }
  function add() {
    byId('k_add').click();
    fixture.detectChanges();
  }

  it('builds an action that subtracts 5 from a game variable, once (spec: Subtract once)', () => {
    create();

    add();
    expect(el.querySelector('.incomplete')).not.toBeNull();
    change('k_0_scope', 'global');
    change('k_0_name', 'points');
    change('k_0_value', 'subtract_from_value');
    change('k_0_amount', '5');
    change('k_0_repeat', 'once');

    expect(el.querySelector('.incomplete')).toBeNull();
    expect(list.getSnakeParams()).toEqual([{ global_condition_name: 'points', set_value: { subtract_from_value: 5 }, repeat: false }]);
  });

  it("shows the event's default repeat and saves none (spec: Default repeat)", () => {
    create([], 'once');
    add();
    change('k_0_scope', 'map');
    change('k_0_name', 'door');
    change('k_0_value', 'no');

    expect(byId<HTMLSelectElement>('k_0_repeat').selectedOptions[0].textContent).toBe('Once (default)');
    expect(list.getSnakeParams()).toEqual([{ map_condition_name: 'door', set_value: false }]);

    create([], 'always');
    add();
    expect(byId<HTMLSelectElement>('k_0_repeat').selectedOptions[0].textContent).toBe('Always (default)');
  });

  it('suggests the names of the scope and warns about a type mismatch', () => {
    create([{ map_condition_name: 'keys', set_value: true }]);
    fixture.componentRef.setInput('suggestions', [
      { scope: 'map', name: 'keys', type: 'number' }, { scope: 'global', name: 'points', type: 'number' }
    ]);
    fixture.detectChanges();

    expect(Array.from(el.querySelectorAll('#k_0_names option')).map(o => o.getAttribute('value'))).toEqual(['keys']);
    expect(el.querySelector('.type-warning')?.textContent).toBe('Elsewhere this variable holds a number.');

    change('k_0_value', 'add_to_value');
    expect(el.querySelector('.type-warning')).toBeNull();
    expect(list.getSnakeParams()).toEqual([{ map_condition_name: 'keys', set_value: { add_to_value: 1 } }]);
  });

  it('saves an action with a previous name unchanged until its number is edited', () => {
    create([{ map_condition_name: 'keys', set_value: { add: 5 } }]);
    expect(byId<HTMLSelectElement>('k_0_value').value).toBe('add_to_value');

    change('k_0_name', 'doors');
    expect(list.getSnakeParams()).toEqual([{ map_condition_name: 'doors', set_value: { add: 5 } }]);

    change('k_0_amount', '6');
    expect(list.getSnakeParams()).toEqual([{ map_condition_name: 'doors', set_value: { add_to_value: 6 } }]);
  });

  describe('variables and calculations', () => {
    const level = '{{map_current_level}}';

    it('adds the level to a map variable (spec: Add the level)', () => {
      create([{ map_condition_name: 'keys', set_value: { add_to_value: 1 } }]);

      change('k_0_amount_kind', 'add');
      change('k_0_amount_t0_type', 'engine');
      const offered = Array.from(byId<HTMLSelectElement>('k_0_amount_t0_engine').options, o => o.textContent?.trim());
      expect(offered).not.toContain('Score');
      change('k_0_amount_t0_engine', 'map_current_level');

      expect(list.getSnakeParams()).toEqual([{ map_condition_name: 'keys', set_value: { add_to_value: { add: [level, 0] } } }]);
    });

    it('sets a calculation (spec: Set a calculation)', () => {
      create([{ map_condition_name: 'keys', set_value: 1 }]);

      change('k_0_amount_kind', 'add');
      change('k_0_amount_t0_type', 'engine');
      change('k_0_amount_t0_engine', 'map_current_level');
      change('k_0_amount_t1_number', '1');

      expect(list.getSnakeParams()).toEqual([{ map_condition_name: 'keys', set_value: { add: [level, 1] } }]);
    });

    it('writes the current name when a previous one takes a calculation (spec: Previous operation name)', () => {
      create([{ map_condition_name: 'keys', set_value: { add: 5 } }]);

      change('k_0_amount_kind', 'add');
      change('k_0_amount_t0_type', 'engine');
      change('k_0_amount_t0_engine', 'map_current_level');

      expect(list.getSnakeParams()).toEqual([{ map_condition_name: 'keys', set_value: { add_to_value: { add: [level, 0] } } }]);
    });
  });

  it('removes actions and keeps one based on a template it cannot find', () => {
    create([{ template: 'open' }, { global_condition_name: 'a', set_value: 1 }]);

    expect(el.querySelector<HTMLSelectElement>('#k_0_use_template')?.value).toBe('open');
    expect(el.querySelector('.template-missing')).not.toBeNull();
    byId('k_1_remove').click();
    fixture.detectChanges();

    expect(list.getSnakeParams()).toEqual([{ template: 'open' }]);
  });
});
