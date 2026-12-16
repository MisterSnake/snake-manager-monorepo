import { Component, ChangeDetectionStrategy, input, signal } from '@angular/core';
import { GlobalMap } from 'src/app/models/globalMap';
import { GlobalAdventure } from 'src/app/models/globalAdventure';
import { MapParameters } from 'src/app/models/mapParameters';

import { EditMapParametersComponent } from '../edit-map-parameters/edit-map-parameters.component';
import { MapListComponent } from '../map-list/map-list.component';

type MapTabKey = 'list' | 'general' | 'desktop' | 'mobile';

/** The list tab only uses `active` and `title`. */
interface MapTab {
  active: boolean;
  title: string;
  mapParameters: MapParameters | null;
  isGeneral: boolean;
  description: string;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EditMapParametersComponent, MapListComponent],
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
        title:'General Device Config',
        description:`General device configuration applies for all devices. 
        This configuration will be overwritten by more specific device configurations.
        `
      }],
      ['desktop', 
      { active : false, 
        mapParameters : null, 
        isGeneral: false, 
        title:'Desktop Config',
        description:`Desktop configuration will only apply if the user is using a computer and not a tablet or smartphone. `
      }], 
      ['mobile', 
      { active : false, 
        mapParameters : null, 
        isGeneral:false, 
        title:'Mobile Config',
        description:`Mobile configuration will only apply if the user is using either a tablet or a smartphone.`
      }]
    ]);
  
    readonly selectedMap = signal<GlobalMap | null>(null);

    // The tab objects are mutated in place; a new array is published after each change so the view refreshes.
    readonly tabsArray = signal<[MapTabKey, MapTab][]>(Array.from(this.tabsInformation.entries()));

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
