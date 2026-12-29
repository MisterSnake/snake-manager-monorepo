import { ComponentFixture, TestBed } from '@angular/core/testing';
import { testImports, testProviders } from '../../../testing/test-setup';
import { FruitData } from '../../models/FruitData';
import { ItemBehaviourComponent } from './item-behaviour.component';

describe('ItemBehaviourComponent', () => {
  let fixture: ComponentFixture<ItemBehaviourComponent>;
  let el: HTMLElement;
  let fruit: FruitData;
  let changes: number;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ItemBehaviourComponent, ...testImports],
      providers: testProviders
    }).compileComponents();
  });

  function create(value: object, queueModeOffered = false) {
    fruit = new FruitData();
    fruit.loadConfiguration(value);
    changes = 0;
    fixture = TestBed.createComponent(ItemBehaviourComponent);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('fruit', fruit);
    fixture.componentRef.setInput('key', 'i');
    fixture.componentRef.setInput('queueModeOffered', queueModeOffered);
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
  function check(id: string, checked: boolean) {
    const box = byId<HTMLInputElement>(id);
    box.checked = checked;
    box.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  it('sets score, discount and growth (spec: Golden fruit)', () => {
    create({ x: 5, y: 3 });

    change('i_add_score_mode', 'number');
    change('i_add_score', '50');
    change('i_add_to_fruit_count_mode', 'number');
    change('i_add_to_fruit_count', '2');
    change('i_grow_snake_mode', 'number');
    change('i_grow_snake', '3');

    expect(fruit.getSnakeParams()).toEqual({ x: 5, y: 3, on_eat: { add_score: 50, add_to_fruit_count: 2, grow_snake: 3 } });
    expect(changes).toBe(6);
  });

  it('leaves out on_eat when its fields go back to the default (spec: All defaults)', () => {
    create({ on_eat: { add_score: false, remove_item: false } });
    expect(byId<HTMLInputElement>('i_stays').checked).toBe(true);

    change('i_add_score_mode', 'default');
    check('i_stays', false);

    expect(fruit.getSnakeParams()).toEqual({});
  });

  it('warns when eating does not place the next item (spec: Not advancing the queue)', () => {
    create({});
    expect(el.querySelector('.places-next-warning')).toBeNull();

    check('i_placesNext', false);

    expect(fruit.getSnakeParams()).toEqual({ on_eat: { continue_with_secuency: false } });
    expect(el.querySelector('.places-next-warning')?.textContent).toContain('the map is not cleared');
  });

  it('marks an item as not counting for the limit (spec: Item outside the limit)', () => {
    create({});
    change('i_discount_item_mode', 'number');
    change('i_discount_item', '2.5');
    change('i_discount_item', '-3');
    expect(el.querySelector<HTMLInputElement>('#i_discount_item')!.value).toBe('2.5');
    expect(fruit.getSnakeParams()).toEqual({ on_put: { discount_item: 2.5 } });
    expect(Array.from(el.querySelector<HTMLSelectElement>('#i_discount_item_kind')!.options, o => o.value)).not.toContain('minus');

    change('i_discount_item_mode', 'none');
    expect(fruit.getSnakeParams()).toEqual({ on_put: { discount_item: false } });
  });

  it('repeats three times right away when eaten (spec: Repeat three times right away when eaten)', () => {
    create({});
    change('i_repeat', 'eat');
    check('i_repeatLimited', true);
    change('i_repeatQuantity', '3');
    change('i_repeatWhere', 'position');
    change('i_repeatDelay', '0');

    expect(fruit.getSnakeParams()).toEqual({ on_eat: { enable_repeat: { quantity: 3, delay: 0 } } });
  });

  it('turns off the repetition when placed when it repeats when eaten (spec: One trigger at a time)', () => {
    create({ on_put: { enable_repeat: { quantity: 2 } } });
    expect(byId<HTMLSelectElement>('i_repeat').value).toBe('put');

    change('i_repeat', 'eat');

    expect(fruit.getSnakeParams()).toEqual({ on_eat: { enable_repeat: { quantity: 2 } } });
    change('i_repeat', 'none');
    expect(fruit.getSnakeParams()).toEqual({});
  });

  it('adds an action when eaten (spec: Counting keys)', () => {
    create({});
    byId('i_eatActions_add').click();
    fixture.detectChanges();
    change('i_eatActions_0_scope', 'map');
    change('i_eatActions_0_name', 'keys');
    change('i_eatActions_0_value', 'add_to_value');

    expect(fruit.getSnakeParams()).toEqual({ on_eat: { set_conditions: [{ map_condition_name: 'keys', set_value: { add_to_value: 1 } }] } });
  });

  it('offers the queue mode only with a condition (spec: Outside the queue, No condition)', () => {
    create({});
    expect(el.querySelector('#i_queueMode')).toBeNull();

    create({ conditions: { map_condition_name: 'open' } }, true);
    change('i_queueMode', 'outside');
    expect(fruit.getSnakeParams()).toEqual({ conditions: { map_condition_name: 'open', use_item_list_secuency: false } });
  });

  it('shows templated parts read-only and keeps them', () => {
    const value = { on_put: { template: 'weight' }, on_eat: { add_score: { template: 'score' }, enable_repeat: 'x' } };
    create(value);

    expect(Array.from(el.querySelectorAll('.templated-badge')).map(b => b.textContent))
      .toEqual(['Set by template "score"', 'Set by template "weight"', 'Saved unchanged']);
    expect(el.querySelector('#i_discount_item_mode')).toBeNull();
    change('i_grow_snake_mode', 'none');
    expect(fruit.getSnakeParams()).toEqual({ ...value, on_eat: { ...value.on_eat, grow_snake: false } });
  });
});
