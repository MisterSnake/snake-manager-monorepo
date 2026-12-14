import { UntypedFormGroup } from '@angular/forms';
import { of } from 'rxjs';
import { Quantity } from '../../models/quantity';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RangeDetailsComponent } from './range-details.component';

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
    fixture.componentRef.setInput('events', of(false));
    fixture.componentRef.setInput('conditionalInput', new UntypedFormGroup({}));
    fixture.componentRef.setInput('buttonOptionList', []);
    fixture.componentRef.setInput('rangeQuantity', new Quantity());
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
