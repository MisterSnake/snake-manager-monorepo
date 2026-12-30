import { Component, ChangeDetectionStrategy, computed, effect, input, signal, untracked, viewChild } from '@angular/core';
import { GlobalMap } from 'src/app/models/globalMap';
import { GlobalAdventure } from 'src/app/models/globalAdventure';
import { MapParameters } from 'src/app/models/mapParameters';
import { SectionParameters } from 'src/app/models/sectionParameters';
import { SectionDevice } from 'src/app/engine/configuration-check';
import { SectionFallback } from '../section-parameters/section-context';

import { EditMapParametersComponent } from '../edit-map-parameters/edit-map-parameters.component';
import { MapListComponent } from '../map-list/map-list.component';
import { MapTestDialogComponent, TestDevice } from '../map-test-dialog/map-test-dialog.component';
import { MenuArtComponent, MenuPicture } from '../menu-art/menu-art.component';

type MapTabKey = 'list' | 'general' | 'desktop' | 'mobile';

/** The list tab only uses `active` and `title`. */
interface MapTab {
  active: boolean;
  art: MenuPicture;
  title: string;
  mapParameters: MapParameters | null;
  isGeneral: boolean;
  description: string;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MenuArtComponent, EditMapParametersComponent, MapListComponent, MapTestDialogComponent],
  selector: 'app-map-editor',
  templateUrl: './map-editor.component.html',
  styleUrls: ['./map-editor.component.css']
})
export class MapEditorComponent {

  readonly globalAdventure = input.required<GlobalAdventure>();


  tabsInformation = new Map<MapTabKey, MapTab>(
    [
      ['list',     
      { 
        active : true,
        art: 'map',
        title:'Map List',
        mapParameters : null,
        isGeneral: false,
        description: '',
      }],
      ['general', 
      { 
        active : false, 
        mapParameters : null, 
        isGeneral: true, 
        art: 'all-devices',
        title:'General Device Config',
        description:`General device configuration applies to all devices. 
        This configuration will be overwritten by more specific device configurations.
        `
      }],
      ['desktop', 
      { active : false, 
        mapParameters : null, 
        isGeneral: false, 
        art: 'desktop',
        title:'Desktop Config',
        description:`Desktop configuration will only apply if the user is using a computer and not a tablet or smartphone. `
      }], 
      ['mobile', 
      { active : false, 
        mapParameters : null, 
        isGeneral:false, 
        art: 'mobile',
        title:'Mobile Config',
        description:`Mobile configuration will only apply if the user is using either a tablet or a smartphone.`
      }]
    ]);
  
    readonly selectedMap = signal<GlobalMap | null>(null);
    /** The map list is creating, deleting or reordering maps: the device tabs offer no test meanwhile. */
    readonly mapsBusy = signal(false);
    private readonly testDialog = viewChild.required(MapTestDialogComponent);

    // The tab objects are mutated in place; a new array is published after each change so the view refreshes.
    readonly tabsArray = signal<[MapTabKey, MapTab][]>(Array.from(this.tabsInformation.entries()));

  constructor() {
    // the adventure is rebuilt when a save renames or converts templates: keep editing the same map of the new one
    effect(() => {
      const maps = this.globalAdventure().mapList ?? [];
      untracked(() => {
        const selected = this.selectedMap();
        if (selected !== null && !maps.includes(selected)) {
          const same = maps.find(map => map.editorId === selected.editorId);
          const active = this.tabsArray().find(([, tab]) => tab.active)?.[0] ?? 'list';
          if (same !== undefined) {
            this.setSelectedMap(same);
            // a device tab without a section of its own gets one to edit
            this.setSelectedTab(active);
          } else {
            // a map that was never saved, gone after a Cancel
            this.selectedMap.set(null);
            this.setSelectedTab('list');
          }
        }
      });
    });
  }

  /** The section a map tab edits (the list tab edits none). */
  deviceOf(tab: MapTabKey): SectionDevice {
    return tab === 'list' ? 'general' : tab;
  }

  /** The selected map's index in the adventure's map list (and so in the saved `custom_maps`). */
  readonly selectedMapIndex = computed(() => {
    this.tabsArray();
    const map = this.selectedMap();
    const index = map === null ? -1 : (this.globalAdventure().mapList ?? []).indexOf(map);
    return index < 0 ? null : index;
  });

  /**
   * For each tab, the sections the game reads after it: map device → map general → adventure device → adventure
   * general. Computed once per change, so each section editor keeps the same array.
   */
  readonly fallbacks = computed((): Record<MapTabKey, readonly SectionFallback[]> => {
    this.tabsArray();
    const global = this.globalAdventure();
    const mapGeneral = this.selectedMap()?.parametersGeneral ?? this.tab('general').mapParameters;
    const adventureGeneral: [string, SectionParameters | null] = ["the adventure's general section", global.generalGlobalConfiguration];
    const present = (sections: [string, SectionParameters | null][]): SectionFallback[] =>
      sections.flatMap(([source, section]) => section === null ? [] : [{ source, section }]);
    return {
      list: [],
      general: present([adventureGeneral]),
      desktop: present([["the map's general section", mapGeneral], ["the adventure's desktop section", global.desktopGlobalConfiguration], adventureGeneral]),
      mobile: present([["the map's general section", mapGeneral], ["the adventure's mobile section", global.mobileGlobalConfiguration], adventureGeneral])
    };
  });

  /** Every key is set when the map is built. */
  private tab(key: MapTabKey): MapTab {
    const tab = this.tabsInformation.get(key);
    if(tab === undefined){
      throw new Error(`missing tab ${key}`);
    }
    return tab;
  }

  private refreshTabs(){
    this.tabsArray.update(tabs => [...tabs]);
  }

  /** Opens the test dialog; its Accept is the click that starts the game. */
  testMap(map: GlobalMap, device: TestDevice){
    this.testDialog().open(this.globalAdventure(), map, device, map === this.selectedMap());
  }

  testSelectedMap(tab: MapTabKey){
    const map = this.selectedMap();
    if(map !== null){
      this.testMap(map, this.testDevice(tab));
    }
  }

  /** The device a tab's Test reads the configuration as; the general tab leaves it to the author's. */
  testDevice(tab: MapTabKey): TestDevice {
    return tab === 'desktop' || tab === 'mobile' ? tab : 'auto';
  }

  setSelectedTab(selectedTab: MapTabKey){

    this.tabsInformation.forEach(x => x.active = false);
    const selectedTabInfo = this.tab(selectedTab);
    selectedTabInfo.active = true;
    if(selectedTab !== "list" && selectedTabInfo.mapParameters == null){
      selectedTabInfo.mapParameters = new MapParameters();
    }
    
    const map = this.selectedMap();
    // the map tabs only open with a map selected
    if(map === null){
      this.refreshTabs();
      return;
    }
    map.parametersGeneral = this.tab('general').mapParameters;
    map.parametersDesktop = this.tab('desktop').mapParameters;
    map.parametersMobile = this.tab('mobile').mapParameters;
    this.refreshTabs();
  }

  /**
   * The device tabs call for attention when a map is chosen in the list: 1 or 2 while they do, taking turns so that
   * choosing another map meanwhile starts it again, and 0 otherwise (showing the panel again would replay it).
   */
  readonly call = signal<0 | 1 | 2>(0);

  pickMap(selected: GlobalMap | null): void {
    this.setSelectedMap(selected);
    this.call.update(call => selected === null ? 0 : call === 1 ? 2 : 1);
  }

  /** The last tab is the last to finish. */
  endCall(event: AnimationEvent): void {
    if (event.target instanceof Element && event.target.matches('.tablinks:last-of-type')) {
      this.call.set(0);
    }
  }

  setSelectedMap(selected : GlobalMap | null){
    this.selectedMap.set(selected);
    if(selected !== null){
      this.tab('general').mapParameters = selected.parametersGeneral;
      this.tab('desktop').mapParameters =  selected.parametersDesktop;
      this.tab('mobile').mapParameters = selected.parametersMobile;
      this.refreshTabs();
    }
  }




}
