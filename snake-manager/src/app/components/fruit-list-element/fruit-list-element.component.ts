import { Component, ChangeDetectionStrategy, computed, input, output } from '@angular/core';
import { FruitData } from 'src/app/models/FruitData';
import { DndDropEvent, DndModule } from 'ngx-drag-drop';


@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DndModule],
  selector: 'app-fruit-list-element',
  templateUrl: './fruit-list-element.component.html',
  styleUrls: ['./fruit-list-element.component.css']
})
export class FruitListElementComponent {

  readonly fruit = input.required<FruitData>();
  readonly isSelected = input.required<boolean>();
  readonly enableSort = input.required<boolean>();
  readonly eventReorderFruit = output<{
    origin: string;
    destination: string;
}>();
  readonly eventSelectFruit = output<FruitData>();
  readonly eventDeleteFruit = output<FruitData>();

  readonly draggable_data = computed(() => ({ originFruitId: this.fruit().id }));



  onDrop(evt: DndDropEvent){
    const fruit = this.fruit();
    if(evt.data.originFruitId !== fruit.id){
      this.eventReorderFruit.emit({origin: evt.data.originFruitId, destination: fruit.id });
    }
  }

  // Keyboard access for the row: Enter or Space selects it, unless the key was pressed on a button inside it.
  selectWithKey(event: Event){
    if(event.target !== event.currentTarget){
      return;
    }
    event.preventDefault();
    this.selectFruit();
  }

  selectFruit(){
    this.eventSelectFruit.emit(this.fruit());
  }

  deleteFruit(){

    this.eventDeleteFruit.emit(this.fruit());
  }

}
