import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { MapListElementComponent } from './map-list-element.component';

describe('MapListElementComponent', () => {
  let component: MapListElementComponent;
  let fixture: ComponentFixture<MapListElementComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [ MapListElementComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(MapListElementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
