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

  describe('calculated values', () => {
    const lastColumn = { add: ['{{map_x_dimension}}', -1] };

    it('shows a calculated position read-only, keeps it on other edits and clears it (spec: Calculated coordinate)', () => {
      const fruit = show({ x: lastColumn, y: 2 });
      expect(el.textContent).toContain('Set by a calculation: map_x_dimension + -1');

      fruit.name = 'edge';
      expect(fruit.getSnakeParams()).toEqual({ x: lastColumn, y: 2, _editor: { name: 'edge' } });

      click('.clear-kept');
      expect(fruit.getSnakeParams()).toEqual({ y: 2, _editor: { name: 'edge' } });
      expect(el.querySelector('.clear-kept')).toBeNull();
      expect(changes).toBe(1);
    });

    it('clears a calculated effect and repetition', () => {
      const fruit = show({ x: 1, y: 2, on_eat: { add_score: '{{map_current_level}}', enable_repeat: { quantity: '{{map_current_level}}' } } });

      click('.clear-kept');
      click('.clear-kept');

      expect(fruit.getSnakeParams()).toEqual({ x: 1, y: 2 });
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
