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
      declarations: [ WallsComponent ],
      imports: testImports,
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(WallsComponent);
    component = fixture.componentInstance;
    component.key = 'test';
    component.inputGroup = new UntypedFormGroup({});
    component.eventSave = of(false);
    component.eventResize = NEVER;
    component.dimensions = { dimensionX: 20, dimensionY: 20 };
    component.enemyDefinitionsParameters = new EnemyDefinitions();
    component.wallsParameters = new WallParameters();
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
