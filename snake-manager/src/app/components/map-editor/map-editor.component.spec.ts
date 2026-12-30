import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { By } from '@angular/platform-browser';
import { GlobalAdventure } from '../../models/globalAdventure';
import { MapListComponent } from '../map-list/map-list.component';
import { MapListElementComponent } from '../map-list-element/map-list-element.component';
import { MapTestDialogComponent } from '../map-test-dialog/map-test-dialog.component';
import { MapEditorComponent } from './map-editor.component';

describe('MapEditorComponent', () => {
  let component: MapEditorComponent;
  let fixture: ComponentFixture<MapEditorComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MapEditorComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(MapEditorComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('globalAdventure', new GlobalAdventure());
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('makes the device tabs call for attention each time a map is chosen, until their animation ends (spec: Map chosen)', () => {
    const adventure = new GlobalAdventure();
    adventure.loadConfiguration({ custom_maps: [{ name: 'a' }, { name: 'b' }] });
    fixture.componentRef.setInput('globalAdventure', adventure);
    fixture.detectChanges();
    const list: MapListComponent = fixture.debugElement.query(By.directive(MapListComponent)).componentInstance;
    const tabs = () => Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.tablinks'));
    const calling = () => tabs().map(tab => tab.className.match(/call-\d/)?.[0] ?? '');
    const pick = (index: number) => { list.eventSelectMap.emit(adventure.mapList![index]); fixture.detectChanges(); };
    const end = (index: number) => { tabs()[index].dispatchEvent(new Event('animationend', { bubbles: true })); fixture.detectChanges(); };

    pick(0);
    expect(calling()).toEqual(['', 'call-1', 'call-1', 'call-1']);
    pick(1);
    expect(calling()).toEqual(['', 'call-2', 'call-2', 'call-2']);
    end(1);
    expect(calling()[3]).toBe('call-2');
    end(3);
    expect(calling()).toEqual(['', '', '', '']);
  });

  describe('testing a map (spec: map-test)', () => {
    let adventure: GlobalAdventure;

    const element = () => fixture.nativeElement as HTMLElement;
    const tabContent = (index: number) => element().querySelectorAll<HTMLElement>('.tabcontent')[index];
    const testButton = (index: number) => tabContent(index).querySelector<HTMLButtonElement>('.test-tab-button');
    const dialog = (): MapTestDialogComponent => fixture.debugElement.query(By.directive(MapTestDialogComponent)).componentInstance;
    const mapList = (): MapListComponent => fixture.debugElement.query(By.directive(MapListComponent)).componentInstance;

    beforeEach(() => {
      adventure = new GlobalAdventure();
      adventure.loadConfiguration({ custom_maps: [{ name: 'a' }, { name: 'b' }] });
      fixture.componentRef.setInput('globalAdventure', adventure);
      fixture.detectChanges();
    });

    it("opens the dialog for the map of a row's Test", () => {
      const open = vi.spyOn(dialog(), 'open');
      const rows = fixture.debugElement.queryAll(By.directive(MapListElementComponent));

      rows[1].nativeElement.querySelector('.test-button').click();

      expect(open).toHaveBeenCalledExactlyOnceWith(adventure, adventure.mapList![1], 'auto', false);
    });

    it('offers a test on each device tab for the selected map, and stays on that tab', () => {
      const open = vi.spyOn(dialog(), 'open');
      component.setSelectedMap(adventure.mapList![1]);
      for (const [index, tab, device] of [[1, 'general', 'auto'], [2, 'desktop', 'desktop'], [3, 'mobile', 'mobile']] as const) {
        component.setSelectedTab(tab);
        fixture.detectChanges();

        testButton(index)!.click();
        fixture.detectChanges();
        expect(open).toHaveBeenLastCalledWith(adventure, adventure.mapList![1], device, true);

        element().querySelector<HTMLButtonElement>('app-map-test-dialog .btn-close')!.click();
        fixture.detectChanges();
        expect(tabContent(index).classList).not.toContain('disabled');
      }
    });

    it('offers none while maps are being reordered or one is being created', () => {
      component.setSelectedMap(adventure.mapList![0]);
      component.setSelectedTab('mobile');
      fixture.detectChanges();
      expect(testButton(3)).not.toBeNull();

      mapList().changeMapOrder(adventure.mapList![0].id, adventure.mapList![1].id);
      fixture.detectChanges();
      expect(testButton(3)).toBeNull();

      mapList().cancelSort();
      fixture.detectChanges();
      expect(testButton(3)).not.toBeNull();

      mapList().createMap();
      fixture.detectChanges();
      expect(element().querySelector('.test-tab-button')).toBeNull();
    });
  });
});
