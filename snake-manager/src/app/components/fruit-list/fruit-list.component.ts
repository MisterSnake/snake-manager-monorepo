import { Component, ChangeDetectionStrategy, ElementRef, afterRenderEffect, computed, input, linkedSignal, output, signal, viewChild, inject } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { ModalDirective } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';
import { FruitData } from 'src/app/models/FruitData';
import { FruitService } from 'src/app/services/fruit.service';
import { clearArray } from 'src/app/utils';
import { JsonPipe } from '@angular/common';
import { ModalModule } from 'ngx-bootstrap/modal';
import { FruitListElementComponent } from '../fruit-list-element/fruit-list-element.component';
import { FruitListDetailComponent } from '../fruit-list-detail/fruit-list-detail.component';
import { SectionContext } from '../section-parameters/section-context';


@Component({
  // Default on purpose: `fruitList` is the model's own array, edited in place by this component and by its
  // parent (walls), and the array reference never changes, so OnPush could not see those edits.
  // eslint-disable-next-line @angular-eslint/prefer-on-push-component-change-detection -- see the comment above
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [JsonPipe, ModalModule, FruitListDetailComponent, FruitListElementComponent],
  selector: 'app-fruit-list',
  templateUrl: './fruit-list.component.html',
  styleUrls: ['./fruit-list.component.css']
})
export class FruitListComponent {
  private fruitService = inject(FruitService);


  public eventDeleteFruit: Subject<{fruitId: number}> = new Subject<{fruitId: number}>();
  public eventCreateFruit: Subject<FruitData> = new Subject<FruitData>();

  readonly eventUpdate = output<FruitData>();
  readonly eventSelect = output<FruitData>();
   readonly fruitList = input.required<FruitData[]>();
   readonly inputGroup = input.required<AbstractControl>();
   /** The list is shuffled every time the map starts (`t_random_order`). */
   readonly shuffle = input(false);
   readonly shuffleChange = output<boolean>();
   /** The ids of the items whose calculated position the board does not draw. */
   readonly notDrawn = input<ReadonlySet<string>>(new Set());
  /** The section this list belongs to (none when the board is used on its own). */
  private readonly section = inject(SectionContext, { optional: true });
  /** The strategies an item without its own uses. */
  readonly inheritedStrategies = computed(() => this.section?.itemInheritedStrategies() ?? null);
  /** The variable names to suggest in an item's conditions and actions. */
  readonly variableSuggestions = computed(() => this.section?.variableSuggestions() ?? []);

  /** The item selected on the board, which also selects the one just placed there. */
  readonly selected = input<FruitData | null>(null);
  readonly selectedFruit = linkedSignal<FruitData | null>(() => this.selected());
  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller');
  /** Brings the selected row into view inside the list only: `scrollIntoView` would also move the page, and the board with it. */
  private readonly showSelected = afterRenderEffect(() => {
    if (this.selected() === null) {
      return;
    }
    const list = this.scroller().nativeElement;
    const row = list.querySelector('li.active')?.getBoundingClientRect();
    if (row === undefined) {
      return;
    }
    const { top, bottom } = list.getBoundingClientRect();
    if (row.bottom > bottom) {
      list.scrollTop += row.bottom - bottom;
    } else if (row.top < top) {
      list.scrollTop -= top - row.top;
    }
  });
  readonly isSorting = signal(false);
  readonly isDeleting = signal(false);
 

  readonly childModal = viewChild.required<ModalDirective>('childModalFruit');
  /** The item whose settings are open in the edit dialog. Every edit there is applied to the item at once. */
  readonly editingFruit = signal<FruitData | null>(null);
  readonly editModal = viewChild.required<ModalDirective>('editModalFruit');

  /** Opens the item's settings in the edit dialog (and selects it on the board). */
  openEdit(fruit: FruitData){
    this.selectFruit(fruit);
    this.editingFruit.set(fruit);
    this.editModal().show();
  }

  /** What the row's badges show, as one value, so the row redraws when it changes. */
  badgesOf(fruit: FruitData): string {
    return JSON.stringify([fruit.repeat, fruit.bases.map(base => [base.form, base.name])]);
  }

  /** The item's own graphic, as one value for the same reason. */
  graphicOf(fruit: FruitData): string {
    return JSON.stringify(fruit.graphic.entries('graphic'));
  }

  /** The graphic its templates give it; one resolved before they were taken away does not count. */
  templateGraphicOf(fruit: FruitData): unknown {
    return fruit.bases.length > 0 || 't_complement' in fruit.templated ? fruit.resolvedGraphic : undefined;
  }

  /** The names of the list's other items, which `fruit` cannot take. */
  namesOfOthers(fruit: FruitData): string[] {
    return this.fruitList().flatMap(other => other !== fruit && other.name !== null ? [other.name] : []);
  }

  closeEdit(){
    this.editModal().hide();
  }

  updateFruit(fruit: FruitData)
  {
    this.eventUpdate.emit(fruit);
  }

  /** The selected item's settings were edited in place: an edit of the map. */
  editFruit(fruit: FruitData){
    this.eventUpdate.emit(fruit);
    this.inputGroup().markAsTouched();
  }

  selectFruit(fruit: FruitData){
    this.selectedFruit.set(fruit);
    this.eventSelect.emit(fruit);
  }

  deleteFruit(fruit: FruitData){
    this.isDeleting.set(true);
    this.childModal().show();
    this.selectFruit(fruit);
  }

  changeFruitOrder(originFruitId: string, targetFruitId: string){
    this.isSorting.set(true);
    const toIndex = this.fruitList().findIndex(x => x.id === targetFruitId);
    const fromElement = this.fruitList().find(x => x.id === originFruitId);
    if(fromElement === undefined){
      return;
    }
    const copyList = this.fruitList().filter(x => x.id !== originFruitId);
    copyList.splice(toIndex, 0, fromElement);
    const fruitList = this.fruitList();
    clearArray(fruitList);
    fruitList.push(...copyList);
    this.inputGroup().markAsTouched();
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

  confirmDeleteFruit(fruit: FruitData | null){
    this.childModal().hide();
    // the modal only opens from deleteFruit(), which selects the fruit
    if(fruit === null){
      this.isDeleting.set(false);
      return;
    }
    const copyList = this.fruitList().filter(x => x !== fruit);
    const fruitList = this.fruitList();
    clearArray(fruitList);
    fruitList.push(...copyList);
    this.eventUpdate.emit(fruit);
    this.isDeleting.set(false);
    this.inputGroup().markAsTouched();
  }



}
