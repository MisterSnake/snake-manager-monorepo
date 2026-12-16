import { GlobalAdventure } from '../../models/globalAdventure';
import { GlobalMap } from '../../models/globalMap';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MapListComponent } from './map-list.component';

describe('MapListComponent', () => {
  let component: MapListComponent;
  let fixture: ComponentFixture<MapListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MapListComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(MapListComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('globalAdventure', new GlobalAdventure());
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // Review item 13: not a bug. A dropped map takes the target's slot, the way moveItemInArray works.
  describe('reordering maps', () => {
    // maps A, B, C, D with ids 1-4
    function adventureWithMaps(): GlobalAdventure {
      const global = new GlobalAdventure();
      global.mapList = ['A', 'B', 'C', 'D'].map((name, index) => {
        const map = new GlobalMap(index + 1);
        map.mapName = name;
        return map;
      });
      return global;
    }
    const names = () => component.maps().map(m => m.mapName);

    beforeEach(() => {
      fixture.componentRef.setInput('globalAdventure', adventureWithMaps());
      fixture.detectChanges();
    });

    it('moves a map dropped downward into the target\'s slot', () => {
      component.changeMapOrder(1, 3); // A onto C
      expect(names()).toEqual(['B', 'C', 'A', 'D']);
    });

    it('moves a map dropped upward into the target\'s slot', () => {
      component.changeMapOrder(4, 2); // D onto B
      expect(names()).toEqual(['A', 'D', 'B', 'C']);
    });

    it('only changes the adventure on Save, and Cancel restores its order', () => {
      const global = component.globalAdventure();
      component.changeMapOrder(1, 3);
      expect(global.mapList?.map(m => m.mapName)).toEqual(['A', 'B', 'C', 'D']);

      component.cancelSort();
      expect(names()).toEqual(['A', 'B', 'C', 'D']);

      component.changeMapOrder(1, 3);
      component.saveSort();
      expect(global.mapList?.map(m => m.mapName)).toEqual(['B', 'C', 'A', 'D']);
    });

    it('restarts from the new adventure\'s maps when the adventure changes', () => {
      component.changeMapOrder(1, 3);
      fixture.componentRef.setInput('globalAdventure', adventureWithMaps());
      fixture.detectChanges();
      expect(names()).toEqual(['A', 'B', 'C', 'D']);
    });
  });
});
