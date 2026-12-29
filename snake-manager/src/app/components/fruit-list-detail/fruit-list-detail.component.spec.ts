import { testImports, testProviders } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FruitListDetailComponent } from './fruit-list-detail.component';
import { FruitData } from '../../models/FruitData';

describe('FruitListDetailComponent', () => {
  let fixture: ComponentFixture<FruitListDetailComponent>;
  let el: HTMLElement;
  let changes: number;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FruitListDetailComponent, ...testImports],
      providers: testProviders
    })
    .compileComponents();
  });

  function show(configuration: object): FruitData {
    const fruit = new FruitData();
    fruit.loadConfiguration(configuration);
    fixture = TestBed.createComponent(FruitListDetailComponent);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('fruit', fruit);
    changes = 0;
    fixture.componentInstance.changed.subscribe(() => changes++);
    fixture.detectChanges();
    return fruit;
  }

  function click(selector: string) {
    el.querySelector<HTMLElement>(selector)!.click();
    fixture.detectChanges();
  }

  describe('negative numbers', () => {
    function type(suffix: string, value: string): string {
      const input = el.querySelector<HTMLInputElement>(`[id$="${suffix}"]`)!;
      input.value = value;
      input.dispatchEvent(new Event('change'));
      fixture.detectChanges();
      return input.value;
    }

    it('are not accepted in a position or in the copies', () => {
      const saved = { x: 5, y: { from: 1, to: 4 }, t_repeat: 3 };
      const fruit = show(saved);

      expect([type('_x_value', '-2'), type('_y_from', '-1'), type('_y_to', '-6'), type('_repeat', '-3')]).toEqual(['5', '1', '4', '3']);
      expect(fruit.getSnakeParams()).toEqual(saved);
      expect(changes).toBe(0);
    });

    it('are accepted in the effects of an item', () => {
      const fruit = show({ x: 1, y: 2, on_eat: { add_score: 3 } });

      type('_add_score', '-10');
      expect(fruit.getSnakeParams()).toEqual({ x: 1, y: 2, on_eat: { add_score: -10 } });
    });
  });

  describe('variables and calculations', () => {
    const level = '{{map_current_level}}';

    function change(suffix: string, value: string) {
      const control = el.querySelector<HTMLInputElement | HTMLSelectElement>(`[id$="${suffix}"]`)!;
      control.value = value;
      control.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    }

    it('builds the last column of an item (spec: Last column)', () => {
      const fruit = show({ x: 5, y: 2 });

      change('_x_value_kind', 'add');
      change('_x_value_t0_type', 'engine');
      change('_x_value_t0_engine', 'map_x_dimension');
      change('_x_value_t1_number', '-1');

      expect(fruit.getSnakeParams()).toEqual({ x: { add: ['{{map_x_dimension}}', -1] }, y: 2 });
    });

    it('takes a calculation in a bound of a range', () => {
      const fruit = show({ x: { from: 1, to: 4 }, y: 2 });

      change('_x_to_kind', 'add');
      change('_x_to_t0_type', 'engine');
      change('_x_to_t0_engine', 'map_current_level');

      expect(fruit.getSnakeParams()).toEqual({ x: { from: 1, to: { add: [level, 0] } }, y: 2 });
    });

    it('offers the fruits required, not the score, for the score of an item (spec: Item)', () => {
      const fruit = show({ x: 1, y: 2, on_eat: { add_score: 3 } });

      change('_add_score_kind', 'add');
      change('_add_score_t0_type', 'engine');
      const offered = Array.from(el.querySelector<HTMLSelectElement>('[id$="_add_score_t0_engine"]')!.options, o => o.textContent?.trim());
      expect(offered).toContain('Fruits required');
      expect(offered).not.toContain('Score');

      change('_add_score_t0_engine', 'map_current_level');
      expect(fruit.getSnakeParams()).toEqual({ x: 1, y: 2, on_eat: { add_score: { add: [level, 0] } } });
    });

    it('edits loaded effects and repetitions, and goes back to numbers', () => {
      const fruit = show({ x: 1, y: 2, on_eat: { add_score: level, enable_repeat: { quantity: level } } });
      expect(fruit.getSnakeParams()).toEqual({ x: 1, y: 2, on_eat: { add_score: level, enable_repeat: { quantity: level } } });

      change('_add_score_kind', 'number');
      change('_repeatQuantity_kind', 'number');

      expect(fruit.getSnakeParams()).toEqual({ x: 1, y: 2, on_eat: { add_score: 1, enable_repeat: { quantity: 1 } } });
    });

    it('takes a calculation in a strategy', () => {
      const fruit = show({ x: 1, y: 2, fail: { expand: 2, margin: 4 } });

      change('_margin_kind', 'add');
      change('_margin_t0_type', 'engine');
      change('_margin_t0_engine', 'map_current_level');
      change('_expand_kind', 'add');
      change('_expand_t0_type', 'engine');
      change('_expand_t0_engine', 'map_current_level');

      expect(fruit.getSnakeParams()).toEqual({ x: 1, y: 2, fail: { expand: { add: [level, 0] }, margin: { add: [level, 0] } } });
      expect(el.querySelector('.strategy-explanation')?.textContent).toContain('grown by (Map level + 0) cells');
    });
  });

  describe('name', () => {
    function typeName(value: string) {
      const input = el.querySelector<HTMLInputElement>('[id$="_name"]')!;
      input.value = value;
      input.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    }

    it('saves the name for the editor only, in _editor, keeping its other keys', () => {
      const fruit = show({ x: 1, y: 2, _editor: { note: 'kept' } });

      typeName('  Golden apple ');
      expect(fruit.getSnakeParams()).toEqual({ x: 1, y: 2, _editor: { note: 'kept', name: 'Golden apple' } });
      typeName('');
      expect(fruit.getSnakeParams()).toEqual({ x: 1, y: 2, _editor: { note: 'kept' } });
      expect(changes).toBe(2);
    });

    it('does not apply a name another item of the list has, whatever its case', () => {
      const fruit = show({ x: 1, y: 2, _editor: { name: 'Key' } });
      fixture.componentRef.setInput('takenNames', ['Golden apple']);
      fixture.detectChanges();

      typeName('golden APPLE');
      expect(fruit.name).toBe('Key');
      expect(el.querySelector('[id$="_name"]')?.classList).toContain('is-invalid');
      expect(el.querySelector('.name-taken')).not.toBeNull();
      expect(changes).toBe(0);

      typeName('Silver apple');
      expect(fruit.name).toBe('Silver apple');
      expect(el.querySelector('.name-taken')).toBeNull();
    });

    it('round-trips a name and keeps an _editor that is not an object', () => {
      const named = show({ x: 1, _editor: { name: 'Door key' } });
      expect(named.name).toBe('Door key');
      expect(named.clone().getSnakeParams()).toEqual({ x: 1, _editor: { name: 'Door key' } });

      const odd = new FruitData();
      odd.loadConfiguration({ x: 1, _editor: 'odd' });
      expect(odd.name).toBeNull();
      expect(odd.getSnakeParams()).toEqual({ x: 1, _editor: 'odd' });
    });
  });

  it('leaves out fail when every strategy is removed (spec: Empty list)', () => {
    const fruit = show({ x: 1, y: 2, fail: [{ retry: 5 }, { expand: true }] });

    click('[id$="_0_remove"]');
    click('[id$="_0_remove"]');

    expect(changes).toBe(2);
    expect(fruit.getSnakeParams()).toEqual({ x: 1, y: 2 });
  });

  it('gives an item without strategies its own list on the first edit', () => {
    const fruit = show({ x: 1 });
    expect(fruit.fail).toBeNull();

    click('[id$="_addGiveUp"]');

    expect(fruit.getSnakeParams()).toEqual({ x: 1, fail: [{ ignore: true }] });
  });

  it('shows a templated fail read-only', () => {
    show({ fail: { template: 'patient' } });

    expect(el.querySelector('.templated-badge')?.textContent).toBe('Set by template "patient"');
    expect(el.querySelector('app-fail-strategy-list')).toBeNull();
  });
});
