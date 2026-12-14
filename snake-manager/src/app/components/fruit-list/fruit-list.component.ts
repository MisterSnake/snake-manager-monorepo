import { Component, ChangeDetectionStrategy, input, output, signal, viewChild } from '@angular/core';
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
  // Default on purpose: `fruitList` is the model's own array, edited in place by this component and by its
  // parent (walls), and the array reference never changes, so OnPush could not see those edits.
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [NgFor, JsonPipe, ModalModule, FruitListElementComponent],
  selector: 'app-fruit-list',
  templateUrl: './fruit-list.component.html',
  styleUrls: ['./fruit-list.component.css']
})
export class FruitListComponent {

  public eventDeleteFruit: Subject<{fruitId: number}> = new Subject<{fruitId: number}>();
  public eventCreteFruit: Subject<FruitData> = new Subject<FruitData>();

  readonly eventUpdate = output<FruitData>();
  readonly eventSelect = output<FruitData>();
   readonly fruitList = input<FruitData[]>(undefined);
   readonly inputGroup = input<UntypedFormGroup>(undefined);

  readonly selectedFruit = signal<FruitData>(null);
  readonly isSorting = signal(false);
  readonly isDeleting = signal(false);
 

  readonly childModal = viewChild<ModalDirective>('childModalFruit');

  constructor(private fruitService: FruitService) {
   }

  updateFruit(fruit: FruitData)
  {
    this.eventUpdate.emit(fruit);
  }

  selectFruit(fruit: FruitData){
    this.selectedFruit.set(fruit);
    this.eventSelect.emit(fruit);
  }

  deleteFruit(fruit: FruitData){
    this.isDeleting.set(true);
    this.childModal().show();
    this.selectedFruit.set(fruit);

  }

  changeFruitOrder(originFruitId: string, destinyFruitId: string){
    this.isSorting.set(true);
    let toIndex = this.fruitList().findIndex(x => x.id === destinyFruitId);
    let fromElement = this.fruitList().find(x => x.id === originFruitId);
    let copyList = this.fruitList().filter(x => x.id !== originFruitId);
    copyList.splice(toIndex, 0, fromElement);
    const fruitList = this.fruitList();
    clearArray(fruitList);
    fruitList.push(...copyList);
    this.inputGroup().markAsTouched();
  }

  cancelSort(){

  }

  saveSort(){

  }

  unselectDeleteFruitModal(){
    if(this.isDeleting()){
      this.isDeleting.set(false);
    }
  }

  declineDeleteFruit(){
    this.childModal().hide();
    this.isDeleting.set(false);
  }

  confirmDeleteFruit(fruit: FruitData){
    this.childModal().hide();
    let copyList = this.fruitList().filter(x => x !== fruit);
    const fruitList = this.fruitList();
    clearArray(fruitList);
    fruitList.push(...copyList);
    this.eventUpdate.emit(fruit);
    this.isDeleting.set(false);
    this.inputGroup().markAsTouched();
  }



}
