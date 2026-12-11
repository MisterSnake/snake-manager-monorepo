import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { EditMapParametersComponent } from './edit-map-parameters.component';

describe('EditMapParametersComponent', () => {
  let component: EditMapParametersComponent;
  let fixture: ComponentFixture<EditMapParametersComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [ EditMapParametersComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(EditMapParametersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
