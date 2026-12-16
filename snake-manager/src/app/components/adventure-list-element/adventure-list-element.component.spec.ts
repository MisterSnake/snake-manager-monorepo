import { Adventure } from '../../models/adventure';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AdventureListElementComponent } from './adventure-list-element.component';

describe('AdventureListElementComponent', () => {
  let component: AdventureListElementComponent;
  let fixture: ComponentFixture<AdventureListElementComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdventureListElementComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(AdventureListElementComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('adventure', new Adventure(1, 'Test adventure', null));
    fixture.componentRef.setInput('isDeleting', false);
    fixture.componentRef.setInput('isCreating', false);
    fixture.componentRef.setInput('isSelected', false);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
