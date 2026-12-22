import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Moment } from '../../models/engineVariables';
import { NumericValueComponent } from './numeric-value.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NumericValueComponent],
  template: `<app-numeric-value [value]="value()" [allowNegative]="allowNegative()" [moment]="moment()" key="v" label="Score" [revision]="revision()" (valueChange)="changed($event)">
    <input id="own" type="number" />
  </app-numeric-value>`
})
class HostComponent {
  readonly value = signal<unknown>(5);
  readonly moment = signal<Moment>('map5');
  readonly revision = signal(0);
  readonly allowNegative = signal(false);
  readonly sent: unknown[] = [];

  changed(value: unknown): void {
    this.sent.push(value);
    this.value.set(value ?? 5);
  }
}

describe('NumericValueComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let el: HTMLElement;

  function create(value: unknown = 5) {
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    host.value.set(value);
    el = fixture.nativeElement;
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
    const control = byId<HTMLSelectElement | HTMLInputElement>(id);
    control.value = value;
    control.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }
  function click(id: string) {
    byId(id).click();
    fixture.detectChanges();
  }
  const offered = (id: string) => Array.from(byId<HTMLSelectElement>(id).options, option => option.textContent?.trim());

  it('starts as a number with the control of the field', () => {
    create();

    expect(byId<HTMLSelectElement>('v_kind').value).toBe('number');
    expect(el.querySelector('#own')).not.toBeNull();
    expect(host.sent).toEqual([]);
  });

  it('offers a number or a calculation, never a variable on its own', () => {
    create(5);
    expect(offered('v_kind')).toEqual(['Number', 'Product', 'Sum']);
    expect(el.querySelectorAll('#v_kind hr')).toHaveLength(1);
    expect(Array.from(el.querySelector('#v_kind')!.children, child => child.tagName)).toEqual(['OPTION', 'HR', 'OPTION', 'OPTION']);

    change('v_kind', 'add');
    change('v_t0_type', 'engine');
    expect(el.querySelector('.value-incomplete')).not.toBeNull();
    change('v_t0_engine', 'map_current_level');
    expect(host.value()).toEqual({ add: ['{{map_current_level}}', 0] });
    expect(el.querySelector('#v_type')).toBeNull();

    change('v_kind', 'number');
    expect(host.sent.at(-1)).toBeNull();
    expect(el.querySelector('#own')).not.toBeNull();
  });

  it('builds the last column (spec: Last column) and starts a sum with the number it had (spec: From a number)', () => {
    create(5);

    change('v_kind', 'add');
    expect(host.value()).toEqual({ add: [5, 0] });

    change('v_t0_type', 'engine');
    expect(host.value()).toEqual({ add: [5, 0] });
    change('v_t0_engine', 'map_x_dimension');
    change('v_t1_number', '-1');

    expect(host.value()).toEqual({ add: ['{{map_x_dimension}}', -1] });
    expect(el.querySelector('.value-summary')?.textContent).toBe('Board width + -1');
  });

  it('adds, reorders and removes terms, and keeps them when the kind changes', () => {
    create({ add: [1, 2] });
    expect(el.querySelector('app-numeric-node')).toBeNull();
    click('v_toggle');

    click('v_addTerm');
    change('v_t2_number', '3');
    click('v_t2_up');
    click('v_t0_remove');
    change('v_kind', 'multiply');

    expect(host.value()).toEqual({ multiply: [3, 2] });
  });

  it('offers in a calculation neither the author\'s variables nor what the game does not know yet', () => {
    create();
    host.moment.set('map2');
    fixture.detectChanges();
    change('v_kind', 'add');
    change('v_t0_type', 'engine');

    expect(offered('v_t0_engine')).toContain('Map level');
    expect(offered('v_t0_engine')).not.toContain('On mobile');
    expect(offered('v_t0_engine')).not.toContain('Board width (cells)');
    expect(offered('v_t0_engine')).not.toContain('Score');
    expect(offered('v_t0_type')).toContain('Game value');
    expect(offered('v_t0_type')).not.toContain('Variable');
  });

  it('keeps a game value saved on its own, warning when the field cannot read it', () => {
    create('{{current_player_score}}');
    const warning = () => el.querySelector('.variable-warning')?.textContent ?? '';
    expect(byId<HTMLSelectElement>('v_kind').selectedOptions[0].textContent?.trim()).toBe('Saved game value');
    expect(el.querySelector('.value-summary')?.textContent).toBe('Score');
    expect(warning()).toContain('does not know this value');

    host.value.set('{{map_future_value}}');
    fixture.detectChanges();
    expect(warning()).toContain('no value with this name');
    host.value.set('{{game_is_mobile}}');
    fixture.detectChanges();
    expect(warning()).toContain('yes/no value, not a number');
    expect(host.sent).toEqual([]);
  });

  it('puts a saved variable in the first term of a calculation', () => {
    create('{{map_current_level}}');

    change('v_kind', 'add');

    expect(host.value()).toEqual({ add: ['{{map_current_level}}', 0] });
  });

  it('does not offer Negative as the value itself unless the field takes negatives', () => {
    create(5);
    expect(offered('v_kind')).toEqual(['Number', 'Product', 'Sum']);

    host.allowNegative.set(true);
    fixture.detectChanges();
    expect(offered('v_kind')).toEqual(['Number', 'Negative', 'Product', 'Sum']);

    host.allowNegative.set(false);
    host.value.set({ minus: 5 });
    fixture.detectChanges();
    expect(offered('v_kind')).toEqual(['Number', 'Negative', 'Product', 'Sum']);
    expect(byId<HTMLSelectElement>('v_kind').value).toBe('minus');
  });

  it('reloads the value when the host cancels', () => {
    create(5);
    change('v_kind', 'add');

    host.value.set(5);
    host.revision.set(1);
    fixture.detectChanges();

    expect(byId<HTMLSelectElement>('v_kind').value).toBe('number');
  });

  it('can be used with the keyboard: every control is a labelled native control', () => {
    create({ add: [1, '{{map_current_level}}'] });
    click('v_toggle');

    const controls = Array.from(el.querySelectorAll<HTMLElement>('select, input, button')).filter(control => control.id !== '');
    expect(controls.length).toBeGreaterThan(5);
    for (const control of controls) {
      expect(control.tabIndex).toBeGreaterThanOrEqual(0);
      expect(control.getAttribute('aria-label') ?? control.textContent?.trim()).toBeTruthy();
    }
    expect(byId('v_kind').getAttribute('aria-label')).toBe('Score: number or calculation');
  });
});
