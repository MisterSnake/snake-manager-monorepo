import { Component, ChangeDetectionStrategy, input, signal } from '@angular/core';
import { GlobalMap } from 'src/app/models/globalMap';
import { GlobalAdventure } from 'src/app/models/globalAdventure';
import { MapParameters } from 'src/app/models/mapParameters';

import { EditMapParametersComponent } from '../edit-map-parameters/edit-map-parameters.component';
import { MapListComponent } from '../map-list/map-list.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EditMapParametersComponent, MapListComponent],
  selector: 'app-map-editor',
  templateUrl: './map-editor.component.html',
  styleUrls: ['./map-editor.component.css']
})
export class MapEditorComponent {

  readonly globalAdventure = input.required<GlobalAdventure>();


  tabsInformation = new Map<string,any>(
    [
      ['list',     
      { 
        active : true,
        title:'Map List',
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
    readonly tabsArray = signal<[string, any][]>(Array.from(this.tabsInformation.entries()));

  private refreshTabs(){
    this.tabsArray.update(tabs => [...tabs]);
  }

  setSelectedTab(selectedTab: string){

    this.tabsInformation.forEach(x => x.active = false);
    const selectedTabInfo = this.tabsInformation.get(selectedTab);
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
    map.parametersGeneral = this.tabsInformation.get('general').mapParameters;
    map.parametersDesktop = this.tabsInformation.get('desktop').mapParameters;
    map.parametersMobile = this.tabsInformation.get('mobile').mapParameters;
    this.refreshTabs();
  }

  setSelectedMap(selected : GlobalMap | null){
    this.selectedMap.set(selected);
    if(selected !== null){
      this.tabsInformation.get('general').mapParameters = selected.parametersGeneral;
      this.tabsInformation.get('desktop').mapParameters =  selected.parametersDesktop;
      this.tabsInformation.get('mobile').mapParameters = selected.parametersMobile;
      this.refreshTabs();
    }
  }




}
