import { Component, EventEmitter, Input, OnInit, Output, ViewChild } from '@angular/core';
import { UntypedFormGroup } from '@angular/forms';
import { ModalDirective } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';
import { FruitData } from 'src/app/models/FruitData';
import { FruitService } from 'src/app/services/fruit.service';
import { clearArray } from 'src/app/utils';
import { NgFor, JsonPipe } from '@angular/common';
import { ModalModule } from 'ngx-bootstrap/modal';
import { FruitListElementComponent } from '../fruit-list-element/fruit-list-element.component';


@Component({
  imports: [NgFor, JsonPipe, ModalModule, FruitListElementComponent],
  selector: 'app-fruit-list',
  templateUrl: './fruit-list.component.html',
  styleUrls: ['./fruit-list.component.css']
})
export class FruitListComponent implements OnInit {

  public eventDeleteFruit: Subject<{fruitId: number}> = new Subject<{fruitId: number}>();
  public eventCreteFruit: Subject<FruitData> = new Subject<FruitData>();

  @Output()  eventUpdate: EventEmitter<FruitData> = new EventEmitter();
  @Output() eventSelect: EventEmitter<FruitData> = new EventEmitter();
   @Input() fruitList: FruitData[];
   @Input() inputGroup: UntypedFormGroup

  selectedFruit: FruitData = null;
  isSorting: boolean = false;
  isDeleting: boolean = false;
 

  @ViewChild('childModalFruit') childModal: ModalDirective;

  constructor(private fruitService: FruitService) {
   }

  ngOnInit(): void {
  }

  updateFruit(fruit: FruitData)
  {
    this.eventUpdate.emit(fruit);
  }

  selectFruit(fruit: FruitData){
    this.selectedFruit = fruit;
    this.eventSelect.emit(fruit);
  }

  deleteFruit(fruit: FruitData){
    this.isDeleting = true;
    this.childModal.show();
    this.selectedFruit = fruit;

  }

  changeFruitOrder(originFruitId: string, destinyFruitId: string){
    this.isSorting = true;
    let toIndex = this.fruitList.findIndex(x => x.id === destinyFruitId);
    let fromElement = this.fruitList.find(x => x.id === originFruitId);
    let copyList = this.fruitList.filter(x => x.id !== originFruitId);
    copyList.splice(toIndex, 0, fromElement);
    clearArray(this.fruitList);
    this.fruitList.push(...copyList);
    this.inputGroup.markAsTouched();
  }

  cancelSort(){

  }

  saveSort(){

  }

  unselectDeleteFruitModal(){
    if(this.isDeleting){
      this.isDeleting = false;
    }
  }

  declineDeleteFruit(){
    this.childModal.hide();
    this.isDeleting = false;
  }

  confirmDeleteFruit(fruit: FruitData){
    this.childModal.hide();
    let copyList = this.fruitList.filter(x => x !== fruit);
    clearArray(this.fruitList);
    this.fruitList.push(...copyList);
    this.eventUpdate.emit(fruit);
    this.isDeleting = false;
    this.inputGroup.markAsTouched();
  }



}
