import { UntypedFormGroup } from '@angular/forms';
import { of, NEVER } from 'rxjs';
import { EnemyDefinitions } from '../../models/enemyDefinitions';
import { WallParameters } from '../../models/wallsParameters';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WallsComponent } from './walls.component';

describe('WallsComponent', () => {
  let component: WallsComponent;
  let fixture: ComponentFixture<WallsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WallsComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(WallsComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('key', 'test');
    fixture.componentRef.setInput('inputGroup', new UntypedFormGroup({}));
    fixture.componentRef.setInput('eventSave', of(false));
    fixture.componentRef.setInput('eventResize', NEVER);
    fixture.componentRef.setInput('dimensions', { dimensionX: 20, dimensionY: 20 });
    fixture.componentRef.setInput('enemyDefinitionsParameters', new EnemyDefinitions());
    fixture.componentRef.setInput('wallsParameters', new WallParameters());
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
