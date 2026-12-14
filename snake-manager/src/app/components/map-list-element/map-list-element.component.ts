import { Component, OnInit, Input, Output, EventEmitter } from '@angular/core';
import { GlobalMap } from 'src/app/models/globalMap';
import { DndDropEvent } from 'ngx-drag-drop';
import { NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DndModule } from 'ngx-drag-drop';

@Component({
  imports: [NgIf, FormsModule, DndModule],
  selector: 'app-map-list-element',
  templateUrl: './map-list-element.component.html',
  styleUrls: ['./map-list-element.component.css']
})
export class MapListElementComponent implements OnInit {

  @Input() mapParameters: GlobalMap = null;
  @Input() isNew: boolean;
  @Input() isSelected: boolean;
  @Input() index: number;
  @Input() disableSort: boolean;
  @Input() enableDelete: boolean;

  draggable_data = {
      originId: 0,
      originIndex: 0
  };
 
  @Output() selectMapEvent: EventEmitter<GlobalMap> = new EventEmitter();
  @Output() deleteMapEvent : EventEmitter<GlobalMap> = new EventEmitter();
  @Output() cancelCreateMapEvent: EventEmitter<GlobalMap> = new EventEmitter();
  @Output() finishCreateMapEvent: EventEmitter<GlobalMap> = new EventEmitter();
  @Output() reorderMap: EventEmitter<{fromId :number, toId: number}> = new EventEmitter<{fromId:number, toId: number}>();


  constructor() { 
    
  }

  ngOnInit(): void {
    this.draggable_data = {originIndex : this.index, originId: this.mapParameters.id};
  }

  cancelCreateMap(){
    this.cancelCreateMapEvent.emit(this.mapParameters);
  }

  selectMap(){
    this.selectMapEvent.emit(this.mapParameters);
  }

  deleteMap(){
    this.deleteMapEvent.emit(this.mapParameters);
  }

  finishCreateMap(){
    this.finishCreateMapEvent.emit(this.mapParameters);
  }

  onDrop(evt){
    if(evt.data.originId !== this.mapParameters.id){
      this.reorderMap.next({fromId: evt.data.originId, toId: this.mapParameters.id });
    }
  }
}
