import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { OnDieParametersComponent } from './on-die-parameters.component';

describe('OnDieParametersComponent', () => {
  let component: OnDieParametersComponent;
  let fixture: ComponentFixture<OnDieParametersComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [ OnDieParametersComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(OnDieParametersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
