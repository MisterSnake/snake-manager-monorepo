import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { FruitListDetailComponent } from './fruit-list-detail.component';

describe('FruitListDetailComponent', () => {
  let component: FruitListDetailComponent;
  let fixture: ComponentFixture<FruitListDetailComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [ FruitListDetailComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FruitListDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
