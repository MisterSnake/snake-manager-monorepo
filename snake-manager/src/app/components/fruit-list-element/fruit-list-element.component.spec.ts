import { FruitData } from '../../models/FruitData';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FruitListElementComponent } from './fruit-list-element.component';

describe('FruitListElementComponent', () => {
  let component: FruitListElementComponent;
  let fixture: ComponentFixture<FruitListElementComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FruitListElementComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FruitListElementComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('fruit', new FruitData());
    fixture.componentRef.setInput('isSelected', false);
    fixture.componentRef.setInput('enableSort', false);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
