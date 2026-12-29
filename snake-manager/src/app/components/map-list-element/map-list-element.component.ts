import { Component, ChangeDetectionStrategy, computed, input, output } from '@angular/core';
import { GlobalMap } from 'src/app/models/globalMap';
import { DndDropEvent } from 'ngx-drag-drop';

import { FormsModule } from '@angular/forms';
import { DndModule } from 'ngx-drag-drop';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, DndModule],
  selector: 'app-map-list-element',
  templateUrl: './map-list-element.component.html',
  styleUrls: ['./map-list-element.component.css']
})
export class MapListElementComponent {

  readonly mapParameters = input.required<GlobalMap>();
  readonly isNew = input.required<boolean>();
  readonly isSelected = input.required<boolean>();
  readonly index = input.required<number>();
  readonly disableSort = input.required<boolean>();
  readonly enableDelete = input.required<boolean>();
  readonly testDisabled = input(false);

  readonly draggable_data = computed(() => ({
      originIndex: this.index(),
      originId: this.mapParameters().id
  }));
 
  readonly selectMapEvent = output<GlobalMap>();
  readonly deleteMapEvent = output<GlobalMap>();
  readonly testMapEvent = output<GlobalMap>();
  readonly cancelCreateMapEvent = output<GlobalMap>();
  readonly finishCreateMapEvent = output<GlobalMap>();
  readonly reorderMap = output<{
    fromId: number;
    toId: number;
}>();



  cancelCreateMap(){
    this.cancelCreateMapEvent.emit(this.mapParameters());
  }

  // Keyboard access for the row: Enter or Space selects it, unless the key was pressed on a button inside it.
  selectWithKey(event: Event){
    if(event.target !== event.currentTarget){
      return;
    }
    event.preventDefault();
    this.selectMap();
  }

  selectWithClick(event: Event){
    if(this.testDisabled() && (event.target as Element).closest('.test-area') !== null){
      return;
    }
    this.selectMap();
  }

  selectMap(){
    this.selectMapEvent.emit(this.mapParameters());
  }

  deleteMap(){
    this.deleteMapEvent.emit(this.mapParameters());
  }

  testMap(){
    this.testMapEvent.emit(this.mapParameters());
  }

  finishCreateMap(){
    this.finishCreateMapEvent.emit(this.mapParameters());
  }

  onDrop(evt: DndDropEvent){
    const mapParameters = this.mapParameters();
    if(evt.data.originId !== mapParameters.id){
      this.reorderMap.emit({fromId: evt.data.originId, toId: mapParameters.id });
    }
  }
}
