import { GlobalMap } from '../../models/globalMap';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MapListElementComponent } from './map-list-element.component';

describe('MapListElementComponent', () => {
  let component: MapListElementComponent;
  let fixture: ComponentFixture<MapListElementComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MapListElementComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(MapListElementComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('mapParameters', new GlobalMap(1));
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
