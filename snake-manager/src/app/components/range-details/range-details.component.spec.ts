import { FormGroup } from '@angular/forms';
import { Subject, of } from 'rxjs';
import { Quantity } from '../../models/quantity';
import { eSelectButton } from '../../enums/eSelectButton';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RangeControls, RangeDetailsComponent } from './range-details.component';

describe('RangeDetailsComponent', () => {
  let component: RangeDetailsComponent;
  let fixture: ComponentFixture<RangeDetailsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RangeDetailsComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(RangeDetailsComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('key', 'test');
    fixture.componentRef.setInput('valueName', 'Fruit Required');
    fixture.componentRef.setInput('events', of(false));
    fixture.componentRef.setInput('conditionalInput', new FormGroup<RangeControls>({}));
    fixture.componentRef.setInput('buttonOptionList', []);
    fixture.componentRef.setInput('rangeQuantity', new Quantity());
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows a quantity with a templated bound read-only and keeps it on save', () => {
    const quantity = new Quantity();
    quantity.loadConfiguration({ min: 1, max: { template: 'most' } });
    fixture.componentRef.setInput('buttonOptionList', [eSelectButton.Fixed, eSelectButton.Range, eSelectButton.Free]);
    fixture.componentRef.setInput('rangeQuantity', quantity);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelector('.templated-badge')?.textContent).toBe('Set by template "most"');
    expect(el.querySelector('input')).toBeNull();

    component.selectOption(eSelectButton.Free);
    component.saveChanges();
    expect(quantity.getSnakeParams()).toEqual({ min: 1, max: { template: 'most' } });
  });

  // Regression: the shown input stayed locked, bound to the control its calculation had disabled.
  describe('the shown inputs', () => {
    const el = () => fixture.nativeElement as HTMLElement;
    const inputs = () => Array.from(el().querySelectorAll<HTMLInputElement>('.number-control input'));
    let events: Subject<boolean>;
    let quantity: Quantity;

    const show = (saved: unknown) => {
      events = new Subject<boolean>();
      quantity = new Quantity();
      quantity.loadConfiguration(saved);
      fixture.componentRef.setInput('events', events);
      fixture.componentRef.setInput('buttonOptionList', [eSelectButton.Fixed, eSelectButton.Range, eSelectButton.Free]);
      fixture.componentRef.setInput('rangeQuantity', quantity);
      fixture.detectChanges();
    };
    const chooseAndCancel = () => {
      const select = el().querySelector<HTMLSelectElement>('.value-kind')!;
      select.value = 'multiply';
      select.dispatchEvent(new Event('change'));
      fixture.detectChanges();
      events.next(false);
      fixture.detectChanges();
    };
    const type = (input: HTMLInputElement, value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
      fixture.detectChanges();
    };

    it('gives back the number, which can be changed and saved', () => {
      show(4);
      chooseAndCancel();

      expect([inputs()[0].disabled, inputs()[0].value]).toEqual([false, '4']);
      type(inputs()[0], '7');
      events.next(true);
      expect(quantity.getSnakeParams()).toBe(7);
    });

    it('does not accept a negative number, but accepts 0', () => {
      show({ min: 1, max: 8 });

      type(inputs()[0], '-1');
      expect(component.conditionalInput().invalid).toBe(true);
      expect(el().textContent).toContain('must be at least 0');
      type(inputs()[0], '0');
      expect(component.conditionalInput().valid).toBe(true);
    });

    it('gives back both ends of a range', () => {
      show({ min: 1, max: 8 });
      chooseAndCancel();

      expect(inputs().map(input => [input.disabled, input.value])).toEqual([[false, '1'], [false, '8']]);
      type(inputs()[0], '3');
      events.next(true);
      expect(quantity.getSnakeParams()).toEqual({ min: 3, max: 8 });
    });
  });
});
