import { ComponentFixture, TestBed } from '@angular/core/testing';
import { testImports, testProviders } from '../../../testing/test-setup';
import { Condition } from '../../models/condition';
import { ConditionEditorComponent } from './condition-editor.component';

describe('ConditionEditorComponent', () => {
  let fixture: ComponentFixture<ConditionEditorComponent>;
  let el: HTMLElement;
  let condition: Condition;
  let changes: number;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConditionEditorComponent, ...testImports],
      providers: testProviders
    }).compileComponents();
  });

  function create(value: unknown, startCollapsed = false) {
    condition = Condition.load(value);
    changes = 0;
    fixture = TestBed.createComponent(ConditionEditorComponent);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('condition', condition);
    fixture.componentRef.setInput('key', 'c');
    fixture.componentRef.setInput('startCollapsed', startCollapsed);
    fixture.componentInstance.changed.subscribe(() => changes++);
    fixture.detectChanges();
  }

  const byId = <T extends HTMLElement>(id: string) => {
    const found = el.querySelector<T>('#' + id);
    if (found === null) {
      throw new Error(`#${id} not found`);
    }
    return found;
  };
  function change(id: string, value: string) {
    const control = byId<HTMLInputElement | HTMLSelectElement>(id);
    control.value = value;
    control.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }
  function click(id: string) {
    byId(id).click();
    fixture.detectChanges();
  }

  it('builds "all of: map keys at least 3; is not true: life hurt" (spec: Key and not hurt)', () => {
    create(true);

    change('c_type', 'and');
    click('c_add');
    click('c_add');
    change('c_0_type', 'verify_range');
    change('c_0_v0_scope', 'map');
    change('c_0_v0_name', 'keys');
    expect(el.querySelector('.range-invalid')).not.toBeNull();
    expect(el.querySelector('.condition-invalid')).not.toBeNull();
    change('c_0_min', '3');
    change('c_1_type', 'is_not_true');
    change('c_1_0_scope', 'life');
    change('c_1_0_name', 'hurt');

    expect(el.querySelector('.condition-invalid')).toBeNull();
    expect(condition.getSnakeParams()).toEqual({
      and: [{ verify_range: { value: { map_condition_name: 'keys' }, min: 3 } }, { is_not_true: { life_condition_name: 'hurt' } }]
    });
    expect(changes).toBeGreaterThan(0);
  });

  it('keeps the children when all-of becomes any-of (spec: Turning all-of into any-of)', () => {
    create({ and: [{ map_condition_name: 'a' }, { map_condition_name: 'b' }] });

    change('c_type', 'or');

    expect(el.querySelectorAll('.condition-children > div > app-condition-node').length).toBe(2);
    expect(byId<HTMLInputElement>('c_1_name').value).toBe('b');
    expect(condition.getSnakeParams()).toEqual({ or: [{ map_condition_name: 'a' }, { map_condition_name: 'b' }] });
  });

  it('marks a range without bounds and reorders and removes children (spec: Range without bounds)', () => {
    create({ and: [{ verify_range: { value: 1, max: 4 } }, { global_condition_name: 'g' }] });
    expect(el.querySelector('.condition-invalid')).toBeNull();

    change('c_0_max', '');
    expect(el.querySelector('.range-invalid')).not.toBeNull();
    expect(condition.invalid).toBe(true);

    click('c_1_up');
    expect(condition.children.map(child => child.kind)).toEqual(['variable', 'verify_range']);
    click('c_1_remove');
    expect(condition.invalid).toBe(false);
    expect(condition.getSnakeParams()).toEqual({ and: [{ global_condition_name: 'g' }] });
  });

  it('builds a sum of two variables (spec: Sum of two variables)', () => {
    create(true);
    change('c_type', 'verify_range');
    change('c_v0_type', 'add');
    change('c_v0_t0_type', 'variable');
    change('c_v0_t0_scope', 'map');
    change('c_v0_t0_name', 'red');
    change('c_v0_t1_type', 'variable');
    change('c_v0_t1_scope', 'map');
    change('c_v0_t1_name', 'blue');
    change('c_min', '5');

    expect(condition.getSnakeParams()).toEqual({ verify_range: { value: { add: [{ map_condition_name: 'red' }, { map_condition_name: 'blue' }] }, min: 5 } });
  });

  it('shows a collapsed condition as one line (spec: Collapsed condition)', () => {
    create({ and: [{ verify_range: { value: { map_condition_name: 'keys' }, min: 3 } }, { is_not_true: { life_condition_name: 'hurt' } }] }, true);

    expect(el.querySelector('.condition-summary')?.textContent).toBe('map keys ≥ 3 and not life hurt');
    expect(el.querySelector('app-condition-node')).toBeNull();
    click('c_toggle');
    expect(el.querySelector('app-condition-node')).not.toBeNull();
    change('c_1_type', 'always');
    expect(el.querySelector('.condition-summary')?.textContent).toBe('map keys ≥ 3 and always');
  });

  it('shows an unreadable node raw and saves it unchanged (spec: Unreadable node)', () => {
    create({ or: [{ xor: [1] }, { template: 'door open' }] });

    expect(el.querySelector('.raw-node')?.textContent).toContain('xor');
    expect(el.querySelector<HTMLSelectElement>('[id$="_use_template"]')?.value).toBe('door open');
    expect(condition.getSnakeParams()).toEqual({ or: [{ xor: [1] }, { template: 'door open' }] });
  });

  it('suggests yes/no variables for conditions and number variables for numbers', () => {
    create({ and: [{ map_condition_name: '' }, { verify_range: { value: { map_condition_name: '' }, min: 1 } }] });
    fixture.componentRef.setInput('suggestions', [
      { scope: 'map', name: 'open', type: 'boolean' }, { scope: 'map', name: 'keys', type: 'number' }, { scope: 'map', name: 'any', type: null }
    ]);
    fixture.detectChanges();

    const options = (id: string) => Array.from(el.querySelectorAll(`#${id} option`)).map(o => o.getAttribute('value'));
    expect(options('c_0_names')).toEqual(['open', 'any']);
    expect(options('c_1_v0_names')).toEqual(['keys', 'any']);
  });

  describe('engine variables', () => {
    it('builds a range on the score and a calculated limit, and "on mobile"', () => {
      create(true);
      condition = Condition.of('verify_range');
      fixture.componentRef.setInput('condition', condition);
      fixture.detectChanges();

      change('c_v0_type', 'engine');
      change('c_v0_engine', 'current_player_score');
      change('c_min', '100');
      expect(condition.getSnakeParams()).toEqual({ verify_range: { value: '{{current_player_score}}', min: 100 } });

      change('c_max_kind', 'multiply');
      change('c_max_t0_type', 'engine');
      change('c_max_t0_engine', 'map_required_fruits');
      change('c_max_t1_number', '0.5');
      expect(condition.getSnakeParams()).toEqual({
        verify_range: { value: '{{current_player_score}}', min: 100, max: { multiply: ['{{map_required_fruits}}', 0.5] } }
      });

      change('c_type', 'mobile');
      expect(condition.getSnakeParams()).toBe('{{game_is_mobile}}');
    });

    it('bounds a range with a new operation (spec: Bound with a new operation)', () => {
      create(true);
      condition = Condition.of('verify_range');
      fixture.componentRef.setInput('condition', condition);
      fixture.detectChanges();
      change('c_v0_type', 'engine');
      change('c_v0_engine', 'current_player_score');

      expect(Array.from(byId<HTMLSelectElement>('c_min_kind').options, option => option.textContent?.trim()))
        .toEqual(['Number', 'Negative', 'Product', 'Sum', 'Absolute value', 'Remainder', 'Power', 'Smallest of', 'Largest of', 'Kept between',
          'Rescaled', 'Rounded', 'Rounded down', 'Rounded up', 'If']);
      change('c_min', '100');
      change('c_min_kind', 'lowest');
      change('c_min_t1_type', 'multiply');
      change('c_min_t1_t0_type', 'engine');
      change('c_min_t1_t0_engine', 'map_current_level');
      change('c_min_t1_t1_number', '30');

      expect(condition.getSnakeParams()).toEqual({
        verify_range: { value: '{{current_player_score}}', min: { lowest: [100, { multiply: ['{{map_current_level}}', 30] }] } }
      });
    });

    it('offers a number as a term of a comparison and "If" in a range limit, with a condition of its own', () => {
      create({ compare_equal: [1, { if: { when: true, then: 2, else: 3 } }] });

      expect(byId('c_v1_when_type')).not.toBeNull();
      expect(Array.from(byId<HTMLSelectElement>('c_v1_when_type').options, option => option.value))
        .toEqual(['always', 'never', 'mobile', 'is_not_true', 'and', 'or', 'compare_equal', 'verify_range']);
    });
  });
});
