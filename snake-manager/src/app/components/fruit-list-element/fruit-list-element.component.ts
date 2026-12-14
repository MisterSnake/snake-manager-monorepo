import { Component, ChangeDetectionStrategy, computed, input, output } from '@angular/core';
import { FruitData } from 'src/app/models/FruitData';
import { DndModule } from 'ngx-drag-drop';


@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DndModule],
  selector: 'app-fruit-list-element',
  templateUrl: './fruit-list-element.component.html',
  styleUrls: ['./fruit-list-element.component.css']
})
export class FruitListElementComponent {

  readonly fruit = input<FruitData>(undefined);
  readonly isSelected = input<boolean>(undefined);
  readonly enableSort = input<boolean>(undefined);
  readonly eventReorderFruit = output<{
    origin: string;
    destiny: string;
}>();
  readonly eventSelectFruit = output<FruitData>();
  readonly eventDeleteFruit = output<FruitData>();

  readonly draggable_data = computed(() => ({ originFruitId: this.fruit().id }));



  constructor() { }

  onDrop(evt){
    const fruit = this.fruit();
    if(evt.data.originFruitId !== fruit.id){
      this.eventReorderFruit.emit({origin: evt.data.originFruitId, destiny: fruit.id });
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

  getPrint(fruit: FruitData){
    const params = fruit.getSnakeParams();
  }
}
