import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FruitData } from 'src/app/models/FruitData';
import { DndModule } from 'ngx-drag-drop';


@Component({
  imports: [DndModule],
  selector: 'app-fruit-list-element',
  templateUrl: './fruit-list-element.component.html',
  styleUrls: ['./fruit-list-element.component.css']
})
export class FruitListElementComponent implements OnInit {

  @Input() fruit : FruitData;
  @Input() isSelected: boolean;
  @Input() enableSort: boolean;
  @Output() eventReorderFruit: EventEmitter<{origin:string, destiny: string}> = new EventEmitter();
  @Output() eventSelectFruit: EventEmitter<FruitData> = new EventEmitter();
  @Output() eventDeleteFruit: EventEmitter<FruitData> = new EventEmitter();

  draggable_data : {
    originFruitId : string
  };



  constructor() { }

  ngOnInit(): void {
    this.draggable_data = { originFruitId: this.fruit.id };
  }

  onDrop(evt){
    if(evt.data.originFruitId !== this.fruit.id){
      this.eventReorderFruit.next({origin: evt.data.originFruitId, destiny: this.fruit.id });
    }
  }

  selectFruit(){
    this.eventSelectFruit.emit(this.fruit);
  }

  deleteFruit(){

    this.eventDeleteFruit.emit(this.fruit);
  }

  getPrint(fruit: FruitData){
    const params = fruit.getSnakeParams();
  }
}
