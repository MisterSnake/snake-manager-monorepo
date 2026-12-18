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

  it('keeps the unknown keys of the dimensions it saves over', () => {
    const parameters = new AdventureGlobalParameters();
    parameters.loadConfiguration({ dimensions: { size_x: 30, size_y: 20, wrap: true } });
    fixture.componentRef.setInput('globalParameters', parameters);
    component.defineDimensions.set(true);
    component.dimensionX.set(40);

    component.saveChanges();

    expect(parameters.getSnakeParams()).toEqual({ dimensions: { size_x: 40, size_y: 20, wrap: true } });
  });
});
