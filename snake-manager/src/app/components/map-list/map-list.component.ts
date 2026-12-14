import { Component, OnInit, Input, Output, EventEmitter, ViewChild } from '@angular/core';
import { GlobalCampaign } from '../../models/globalCampaign';
import { GlobalMap } from 'src/app/models/globalMap';
import { ModalDirective } from 'ngx-bootstrap/modal';
import { EventBusService } from 'src/app/services/event-bus.service';
import { EmitEvent } from 'src/app/models/EmitEvent';
import { eEmitEvent } from 'src/app/enums/eEmitEvent';
import { NgIf, NgFor } from '@angular/common';
import { ModalModule } from 'ngx-bootstrap/modal';
import { MapListElementComponent } from '../map-list-element/map-list-element.component';

@Component({
  imports: [NgIf, NgFor, ModalModule, MapListElementComponent],
  selector: 'app-map-list',
  templateUrl: './map-list.component.html',
  styleUrls: ['./map-list.component.css']
})
export class MapListComponent implements OnInit {


  @Output() eventFinishCreateMap : EventEmitter<boolean> = new EventEmitter();
  @Output() eventSelectMap : EventEmitter<GlobalMap> = new EventEmitter();

  mapIndex: number = 0; 
  private _globalCampaign: GlobalCampaign = null;
  @Input() set globalCampaign(value: GlobalCampaign){
    this._globalCampaign =  value;
    if(this._globalCampaign.mapList === null ){
      this._globalCampaign.mapList = [];
    }
    this.mapIndex =  this._globalCampaign.mapList.map(x => x.id).reduce((currentMax,currentValue) => currentValue > currentMax? currentValue: currentMax,0) + 1;
  }
  get globalCampaign(): GlobalCampaign{
    return this._globalCampaign;
  }

  private _sortedMaps = null;
  get maps(): GlobalMap[]{
    if(this._sortedMaps === null){
      this._sortedMaps = [...this._globalCampaign.mapList];
    }
    return this._sortedMaps;
  }
  set maps(value: GlobalMap[]){
    this._sortedMaps = value;
  }

  selectedMap: GlobalMap = null;
  isDeleting: boolean = false;
  isCreating: boolean = false;
  enableAdd: boolean = true;
  isSorting: boolean = false;
  disableSort: boolean = false;

  get selectedMapName(): string {
    return this.selectedMap !== null ? this.selectedMap.mapName : '';
  }

  @ViewChild('childModalMap') childModal: ModalDirective;

  constructor( private _eventBus : EventBusService) { }

  ngOnInit(): void {
  }

  selectMap(map: GlobalMap){
    this.selectedMap = map;
    this.eventSelectMap.emit(map);
  }

  createMap(){
    this.enableAdd = false;
    this.isCreating = true;
    this.disableSort = true;
    let newMap = new GlobalMap(this.mapIndex++);
    this.selectedMap = newMap;
    this.globalCampaign.mapList.push(this.selectedMap);
    this.maps = [...this.globalCampaign.mapList];
    this.eventSelectMap.emit(null);
    
  }

  finishCreateMap(){
    this.enableAdd = true;
    this.disableSort = false;
    this.isCreating = false;
    this.eventSelectMap.emit(this.selectedMap);
    this._eventBus.emit( new EmitEvent(eEmitEvent.updateJson, null));
  }

  cancelCreateMap(){
    this.globalCampaign.mapList = this.globalCampaign.mapList.filter( x => this.selectedMap.id !== x.id);
    this.maps = [...this.globalCampaign.mapList];
    this.enableAdd = true;
    this.disableSort = false;
    this.isCreating = false;
    this.selectedMap = null;
  }

  deleteMap(map: GlobalMap){
    this.isDeleting = true;
    this.enableAdd = false;
    this.disableSort = true;
    this.childModal.show();
    this.selectedMap = map;
  }

  confirmDeleteMap(){
    this.globalCampaign.mapList = this.globalCampaign.mapList.filter( x => this.selectedMap.id !== x.id);
    this.maps = [...this.globalCampaign.mapList];
    this.selectedMap = null;
    this.eventSelectMap.emit(null);
    this.enableAdd = true;
    this.isDeleting = false;
    this.disableSort = false;
    this.childModal.hide();
    this._eventBus.emit( new EmitEvent(eEmitEvent.updateJson, null));
  }


  declineDeleteMap(){
    this.childModal.hide();
    this.isDeleting = false;
    this.disableSort = false;
  }


  unselectDeleteMapModal(){
    if(this.isDeleting){
      this.isDeleting = false;
    }
    this.disableSort = false;
    this.enableAdd = true;
  }

  changeMapOrder(fromId: number, toId: number){
    //this.selectedMap = null;
    let toIndex = this.maps.findIndex(x => x.id === toId)
    let fromElement = this.maps.find(x => x.id === fromId)
    let sorted = this.maps.filter(x => x.id !== fromElement.id);
    sorted.splice(toIndex, 0, fromElement);
    this.maps = sorted;
    this.isSorting = true;
    this.enableAdd = false;
  }

  saveSort(){
    this.globalCampaign.mapList = [...this.maps];
    this._eventBus.emit( new EmitEvent(eEmitEvent.updateJson, null));
    this.isSorting = false;
    this.enableAdd = true;
  }

  cancelSort(){
    this.maps = [...this.globalCampaign.mapList];
    this.isSorting = false;
    this.enableAdd = true;
  }
}
