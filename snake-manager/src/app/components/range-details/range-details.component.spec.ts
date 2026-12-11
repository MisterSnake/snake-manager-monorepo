import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { RangeDetailsComponent } from './range-details.component';

describe('RangeDetailsComponent', () => {
  let component: RangeDetailsComponent;
  let fixture: ComponentFixture<RangeDetailsComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [ RangeDetailsComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(RangeDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
