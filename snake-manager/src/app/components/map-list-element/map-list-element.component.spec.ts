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
    fixture.componentRef.setInput('isNew', false);
    fixture.componentRef.setInput('isSelected', false);
    fixture.componentRef.setInput('index', 0);
    fixture.componentRef.setInput('disableSort', false);
    fixture.componentRef.setInput('enableDelete', true);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  const testButton = () => fixture.nativeElement.querySelector('.test-button') as HTMLButtonElement | null;

  it('asks to test the map', () => {
    const tested = vi.fn();
    component.testMapEvent.subscribe(tested);

    testButton()!.click();

    expect(tested).toHaveBeenCalledOnce();
  });

  it('offers no Test button while a map is being created, deleted or reordered', () => {
    fixture.componentRef.setInput('enableDelete', false);
    fixture.detectChanges();

    expect(testButton()).toBeNull();
  });
});
