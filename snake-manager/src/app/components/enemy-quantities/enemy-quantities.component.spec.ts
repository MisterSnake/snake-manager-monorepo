import { FormGroup } from '@angular/forms';
import { of } from 'rxjs';
import { MapParameters } from '../../models/mapParameters';
import { EnemyDefinitions } from '../../models/enemyDefinitions';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EnemyQuantitiesComponent, EnemyQuantitiesControls } from './enemy-quantities.component';

describe('EnemyQuantitiesComponent', () => {
  let component: EnemyQuantitiesComponent;
  let fixture: ComponentFixture<EnemyQuantitiesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EnemyQuantitiesComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(EnemyQuantitiesComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('key', 'test');
    fixture.componentRef.setInput('enemyQuantitiesInput', new FormGroup<EnemyQuantitiesControls>({}));
    fixture.componentRef.setInput('events', of(false));
    fixture.componentRef.setInput('eventSyncObservable', of(false));
    fixture.componentRef.setInput('mapParameters', new MapParameters());
    fixture.componentRef.setInput('enemyQuantities', new EnemyDefinitions());
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
