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

/** What the selector of a field offers around "Negative", in the order of its groups. */
const BEFORE_NEGATIVE = ['Number'];
const AFTER_NEGATIVE = ['Product', 'Sum', 'Absolute value', 'Remainder', 'Power', 'Smallest of', 'Largest of', 'Kept between', 'Rescaled',
  'Rounded', 'Rounded down', 'Rounded up', 'If'];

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
    expect(offered('v_kind')).toEqual([...BEFORE_NEGATIVE, ...AFTER_NEGATIVE]);
    // a separator after Number and between the groups of operations
    const children = Array.from(el.querySelector('#v_kind')!.children, child => child.tagName === 'HR' ? '|' : child.textContent?.trim());
    expect(children.join(',')).toBe('Number,|,Product,Sum,Absolute value,Remainder,Power,|,Smallest of,Largest of,Kept between,Rescaled,|,'
      + 'Rounded,Rounded down,Rounded up,|,If');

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
    expect(offered('v_kind')).toEqual([...BEFORE_NEGATIVE, ...AFTER_NEGATIVE]);

    host.allowNegative.set(true);
    fixture.detectChanges();
    expect(offered('v_kind')).toEqual([...BEFORE_NEGATIVE, 'Negative', ...AFTER_NEGATIVE]);

    host.allowNegative.set(false);
    host.value.set({ minus: 5 });
    fixture.detectChanges();
    expect(offered('v_kind')).toEqual([...BEFORE_NEGATIVE, 'Negative', ...AFTER_NEGATIVE]);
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

  describe('the operations of engine 1.6.0', () => {
    const labels = () => Array.from(el.querySelectorAll('.slot-label'), label => label.textContent?.trim());

    it('builds "Map level × 2, kept between 3 and 12" with a label on each slot (spec: Kept between)', () => {
      create(5);

      change('v_kind', 'clamp');
      expect(host.value()).toEqual({ clamp: { value: 5, min: 0, max: 10 } });
      expect(labels()).toEqual(['Value', 'Minimum', 'Maximum']);
      change('v_t0_type', 'multiply');
      change('v_t0_t0_type', 'engine');
      change('v_t0_t0_engine', 'map_current_level');
      change('v_t0_t1_number', '2');
      change('v_t1_number', '3');
      change('v_t2_number', '12');

      expect(host.value()).toEqual({ clamp: { value: { multiply: ['{{map_current_level}}', 2] }, min: 3, max: 12 } });
      expect(byId('v_toggle').parentElement?.querySelector('.value-summary')?.textContent).toBe('Map level × 2, between 3 and 12');
    });

    it('groups the kinds of a term, after Number and Game value (spec: groups shown in a term)', () => {
      create(5);
      change('v_kind', 'add');

      const kinds = Array.from(byId('v_t0_type').children, child => child.tagName === 'HR' ? '|' : child.textContent?.trim());
      expect(kinds.join(',')).toBe('Number,Game value,|,Negative,Product,Sum,Absolute value,Remainder,Power,|,Smallest of,Largest of,'
        + 'Kept between,Rescaled,|,Rounded,Rounded down,Rounded up,|,If');
    });

    it('lists the values of "Smallest of" and keeps at least the two the game needs to be complete', () => {
      create(5);
      change('v_kind', 'lowest');
      click('v_t1_remove');

      expect(el.querySelector('.value-incomplete')).not.toBeNull();
      expect(host.sent[host.sent.length - 1]).toEqual({ lowest: [5, 0] });
      click('v_addTerm');
      change('v_t1_number', '9');
      expect(host.value()).toEqual({ lowest: [5, 9] });
    });

    it('sets the speed by device with "If" (spec: Speed by device)', () => {
      host.moment.set('map2');
      create(21);

      change('v_kind', 'if');
      change('v_t0_number', '28');
      change('v_t1_number', '21');

      expect(host.value()).toEqual({ if: { when: '{{game_is_mobile}}', then: 28, else: 21 } });
      expect(el.querySelector('.value-summary')?.textContent).toBe('If on mobile: 28, otherwise 21');
      expect(labels()).toEqual(['Then', 'Otherwise']);
    });

    it('offers only the conditions the game decides when it reads the field (spec: What the condition offers)', () => {
      host.moment.set('map4');
      create({ if: { when: true, then: 3, else: 5 } });
      click('v_toggle');

      expect(offered('v_when_type')).toEqual(['Always', 'Never', 'On mobile', 'Not', 'All of', 'Any of', 'Numbers are equal', 'Number within a range']);
      change('v_when_type', 'verify_range');
      expect(byId('v_when_v0_type').querySelector('option[value="variable"]')).toBeNull();
      change('v_when_v0_type', 'engine');
      const names = Array.from(byId<HTMLSelectElement>('v_when_v0_engine').options, option => option.textContent?.trim());
      expect(names).toContain('Map level');
      expect(names).not.toContain('Score');
      expect(names).not.toContain('Board width');
      // the moment of the field limits what a condition inside it can read
      expect(host.sent).toEqual([]);
      change('v_when_v0_engine', 'map_current_level');
      change('v_when_min', '2');
      expect(host.value()).toEqual({ if: { when: { verify_range: { value: '{{map_current_level}}', min: 2 } }, then: 3, else: 5 } });
    });

    it('starts the condition of an "If" without author variables when nested conditions are added', () => {
      create({ if: { when: { and: [] }, then: 3, else: 5 } });
      click('v_toggle');
      click('v_when_add');

      expect(host.value()).toEqual({ if: { when: { and: [true] }, then: 3, else: 5 } });
    });

    it('shows a loaded "If" whose condition the game does not accept read-only, and saves it unchanged (spec: Loaded condition the game does not accept)', () => {
      const value = { if: { when: { global_condition_name: 'door' }, then: 3, else: 5 } };
      create(value);
      click('v_toggle');

      expect(el.querySelector('.raw-node')?.textContent).toContain('door');
      expect(el.querySelector('#v_t0_number')).toBeNull();
      expect(host.sent).toEqual([]);
      expect(host.value()).toEqual(value);
    });
  });
});
