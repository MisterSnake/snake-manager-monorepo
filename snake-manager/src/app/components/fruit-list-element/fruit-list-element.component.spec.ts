import { FruitData } from '../../models/FruitData';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FruitListElementComponent } from './fruit-list-element.component';

describe('FruitListElementComponent', () => {
  let component: FruitListElementComponent;
  let fixture: ComponentFixture<FruitListElementComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ FruitListElementComponent ],
      imports: testImports,
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FruitListElementComponent);
    component = fixture.componentInstance;
    component.fruit = new FruitData();
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
