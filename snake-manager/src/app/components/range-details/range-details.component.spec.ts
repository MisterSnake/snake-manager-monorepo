import { FormGroup } from '@angular/forms';
import { of } from 'rxjs';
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
});
