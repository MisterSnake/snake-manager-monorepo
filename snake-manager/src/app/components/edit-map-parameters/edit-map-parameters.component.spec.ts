import { MapParameters } from '../../models/mapParameters';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditMapParametersComponent } from './edit-map-parameters.component';

describe('EditMapParametersComponent', () => {
  let component: EditMapParametersComponent;
  let fixture: ComponentFixture<EditMapParametersComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditMapParametersComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(EditMapParametersComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('key', 'test');
    fixture.componentRef.setInput('isGeneral', true);
    fixture.componentRef.setInput('title', 'General');
    fixture.componentRef.setInput('description', '');
    fixture.componentRef.setInput('mapParameters', new MapParameters());
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
