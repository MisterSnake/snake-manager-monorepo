import { Component, OnInit, Input } from '@angular/core';
import { GlobalMap } from 'src/app/models/globalMap';
import { GlobalCampaign } from 'src/app/models/globalCampaign';
import { MapParameters } from 'src/app/models/mapParameters';
import { NgIf, NgFor } from '@angular/common';
import { EditMapParametersComponent } from '../edit-map-parameters/edit-map-parameters.component';
import { MapListComponent } from '../map-list/map-list.component';

@Component({
  imports: [NgIf, NgFor, EditMapParametersComponent, MapListComponent],
  selector: 'app-map-editor',
  templateUrl: './map-editor.component.html',
  styleUrls: ['./map-editor.component.css']
})
export class MapEditorComponent implements OnInit {

  @Input() globalCampaign: GlobalCampaign;


  tabsInformation: Map<string,any> = new Map(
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
  
    selectedMap: GlobalMap = null; 
  
    tabsArray : [string, any][]= Array.from(this.tabsInformation.entries());

  constructor() { }

  ngOnInit(): void {
  }

  setSelectedTab(selectedTab: string){

    this.tabsInformation.forEach(x => x.active = false);
    let selectedTabInfo = this.tabsInformation.get(selectedTab);
    selectedTabInfo.active = true;
    if(selectedTab !== "list" && selectedTabInfo.mapParameters == null){
      selectedTabInfo.mapParameters = new MapParameters();
    }
    
    this.selectedMap.parametersGeneral = this.tabsInformation.get('general').mapParameters;
    this.selectedMap.parametersDesktop = this.tabsInformation.get('desktop').mapParameters;
    this.selectedMap.parametersMobile = this.tabsInformation.get('mobile').mapParameters;

  }

  setSelectedMap(selected : GlobalMap){
    this.selectedMap = selected;
    if(selected !== null){
      this.tabsInformation.get('general').mapParameters = this.selectedMap.parametersGeneral;
      this.tabsInformation.get('desktop').mapParameters =  this.selectedMap.parametersDesktop;
      this.tabsInformation.get('mobile').mapParameters = this.selectedMap.parametersMobile;
    }
  }




}
