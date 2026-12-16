import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditAdventureParametersComponent } from './edit-adventure-parameters.component';
import { AdventureGlobalParameters } from '../../models/adventureGlobalParameters';

describe('EditAdventureParametersComponent', () => {
  let component: EditAdventureParametersComponent;
  let fixture: ComponentFixture<EditAdventureParametersComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditAdventureParametersComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(EditAdventureParametersComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('globalParameters', new AdventureGlobalParameters());
    fixture.componentRef.setInput('isGeneral', true);
    fixture.componentRef.setInput('title', 'General');
    fixture.componentRef.setInput('description', '');
    fixture.componentRef.setInput('key', 'test');
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
