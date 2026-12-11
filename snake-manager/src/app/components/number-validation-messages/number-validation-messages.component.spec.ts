import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { NumberValidationMessagesComponent } from './number-validation-messages.component';

describe('NumberValidtionMessagesComponent', () => {
  let component: NumberValidationMessagesComponent;
  let fixture: ComponentFixture<NumberValidationMessagesComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [ NumberValidationMessagesComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(NumberValidationMessagesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
