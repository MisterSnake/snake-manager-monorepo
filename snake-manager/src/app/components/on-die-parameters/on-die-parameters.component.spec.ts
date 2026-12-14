import { UntypedFormGroup } from '@angular/forms';
import { of } from 'rxjs';
import { MapParameters } from '../../models/mapParameters';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OnDieParametersComponent } from './on-die-parameters.component';

describe('OnDieParametersComponent', () => {
  let component: OnDieParametersComponent;
  let fixture: ComponentFixture<OnDieParametersComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OnDieParametersComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(OnDieParametersComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('key', 'test');
    fixture.componentRef.setInput('inputsOnDie', new UntypedFormGroup({}));
    fixture.componentRef.setInput('events', of(false));
    fixture.componentRef.setInput('mapParameters', new MapParameters());
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
