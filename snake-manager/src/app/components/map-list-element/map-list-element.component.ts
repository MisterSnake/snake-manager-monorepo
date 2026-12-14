import { Component, ChangeDetectionStrategy, computed, input, output } from '@angular/core';
import { GlobalMap } from 'src/app/models/globalMap';
import { DndDropEvent } from 'ngx-drag-drop';
import { NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DndModule } from 'ngx-drag-drop';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIf, FormsModule, DndModule],
  selector: 'app-map-list-element',
  templateUrl: './map-list-element.component.html',
  styleUrls: ['./map-list-element.component.css']
})
export class MapListElementComponent {

  readonly mapParameters = input<GlobalMap>(null);
  readonly isNew = input<boolean>(undefined);
  readonly isSelected = input<boolean>(undefined);
  readonly index = input<number>(undefined);
  readonly disableSort = input<boolean>(undefined);
  readonly enableDelete = input<boolean>(undefined);

  readonly draggable_data = computed(() => ({
      originIndex: this.index(),
      originId: this.mapParameters().id
  }));
 
  readonly selectMapEvent = output<GlobalMap>();
  readonly deleteMapEvent = output<GlobalMap>();
  readonly cancelCreateMapEvent = output<GlobalMap>();
  readonly finishCreateMapEvent = output<GlobalMap>();
  readonly reorderMap = output<{
    fromId: number;
    toId: number;
}>();


  constructor() { 
    
  }

  cancelCreateMap(){
    this.cancelCreateMapEvent.emit(this.mapParameters());
  }

  selectMap(){
    this.selectMapEvent.emit(this.mapParameters());
  }

  deleteMap(){
    this.deleteMapEvent.emit(this.mapParameters());
  }

  finishCreateMap(){
    this.finishCreateMapEvent.emit(this.mapParameters());
  }

  onDrop(evt){
    const mapParameters = this.mapParameters();
    if(evt.data.originId !== mapParameters.id){
      this.reorderMap.emit({fromId: evt.data.originId, toId: mapParameters.id });
    }
  }
}
