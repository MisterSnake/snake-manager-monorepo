import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { FruitListElementComponent } from './fruit-list-element.component';

describe('FruitListElementComponent', () => {
  let component: FruitListElementComponent;
  let fixture: ComponentFixture<FruitListElementComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [ FruitListElementComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FruitListElementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
