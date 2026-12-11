import { UntypedFormGroup } from '@angular/forms';
import { of } from 'rxjs';
import { MapParameters } from '../../models/mapParameters';
import { EnemyDefinitions } from '../../models/enemyDefinitions';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EnemyQuantitiesComponent } from './enemy-quantities.component';

describe('EnemyQuantitiesComponent', () => {
  let component: EnemyQuantitiesComponent;
  let fixture: ComponentFixture<EnemyQuantitiesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ EnemyQuantitiesComponent ],
      imports: testImports,
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(EnemyQuantitiesComponent);
    component = fixture.componentInstance;
    component.key = 'test';
    component.enemyQuantitiesInput = new UntypedFormGroup({});
    component.events = of(false);
    component.eventSyncObservable = of(false);
    component.mapParameters = new MapParameters();
    component.enemyQuantities = new EnemyDefinitions();
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
