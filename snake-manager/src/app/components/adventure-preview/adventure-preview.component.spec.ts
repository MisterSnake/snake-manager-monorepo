import { Adventure } from '../../models/adventure';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AdventurePreviewComponent } from './adventure-preview.component';

describe('AdventurePreviewComponent', () => {
  let component: AdventurePreviewComponent;
  let fixture: ComponentFixture<AdventurePreviewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdventurePreviewComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(AdventurePreviewComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('adventure', new Adventure(1, 'Test adventure', null));
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
