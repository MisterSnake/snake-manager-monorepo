import { UntypedFormGroup } from '@angular/forms';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NumberValidationMessagesComponent } from './number-validation-messages.component';

describe('NumberValidtionMessagesComponent', () => {
  let component: NumberValidationMessagesComponent;
  let fixture: ComponentFixture<NumberValidationMessagesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ NumberValidationMessagesComponent ],
      imports: testImports,
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(NumberValidationMessagesComponent);
    component = fixture.componentInstance;
    component.inputForm = new UntypedFormGroup({});
    component.inputs = [];
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
