import { Component, ElementRef, AfterViewChecked, ChangeDetectionStrategy, computed, signal, viewChild, inject } from '@angular/core';
import { AdventureService, loadPlayableConfiguration } from '../../services/adventure.service';
import { Adventure } from '../../models/adventure';
import { AdventureDto } from '../../models/adventureDto';
import { AdventureListElementComponent} from '../adventure-list-element/adventure-list-element.component';
import { ModalDirective } from 'ngx-bootstrap/modal';

import { ModalModule } from 'ngx-bootstrap/modal';
import { DatePipe } from '@angular/common';
import { ToastrService } from 'ngx-toastr';
import { GamePlayerService } from '../../services/game-player.service';
import { AdventureImagesComponent } from '../adventure-images/adventure-images.component';
import { MenuArtComponent } from '../menu-art/menu-art.component';



@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AdventureImagesComponent, MenuArtComponent, ModalModule, AdventureListElementComponent, DatePipe],
  selector: 'app-adventure-list',
  templateUrl: './adventure-list.component.html',
  styleUrls: ['./adventure-list.component.css']
})
export class AdventureListComponent implements AfterViewChecked  {
  private adventureService = inject(AdventureService);
  private _toastr = inject(ToastrService);
  private player = inject(GamePlayerService);


  private readonly myScrollContainer = viewChild.required<ElementRef>('scrollMe');
  readonly childModal = viewChild.required<ModalDirective>('childModal');
  readonly adventures = signal<Adventure[]>([]);
  readonly selectedAdventure = signal<Adventure | null>(null);
  readonly isDeleting = signal(false);
  maximumId = 1;
  mustScrollToBottom = false;

  readonly selectedAdventureName = computed(() => this.selectedAdventure()?.name ?? '');

  // Plain method, not computed(): list elements flip `isNew` in place, so it must be re-read on every check.
  enableAdd(): boolean{
    return this.adventures().every(x => !x.isNew);
  }

  constructor() {
    this.loadAdventures();
  }

  ngAfterViewChecked(): void {
    if(this.mustScrollToBottom){
      this.scrollToBottom();
      this.mustScrollToBottom = false;
    }
  }

  private loadAdventures(): void {
    this.maximumId = 1;
    this.adventureService.getMyAdventures().subscribe({
      next: (x) => {
        const adventures = this.getAdventureData(x);
        this.adventures.set(adventures);
        if(adventures.length > 0){
          this.maximumId = adventures.reduce((max, current )=> current.id > max.id ? current: max).id +1;
        }
      },
      error: () => this._toastr.error('The adventure list could not be loaded.', 'Error')
    });
  }

  private getAdventureData(data : AdventureDto[]): Adventure[]{
    let id = 1;
    const response = data.map(data => {
      const adventure = new Adventure(id++,data.name, data.configuration ? data.configuration : {} ,false,data.description,data._id , data.date, data.ready);
      adventure.previewVersions = data.preview_versions ?? [];
      return adventure;
    });
    return response;
  }

  // Adventures are mutated in place by their editors; publish a new array so the list re-renders.
  protected refreshList(): void {
    this.adventures.update(list => [...list]);
  }

  /** Stays on the list: the player opens on top of it. Must run within the click (full screen). */
  play(adventure: Adventure){
    const dbId = adventure.dbId;
    if(dbId === null){
      return;
    }
    void this.player.play(() => loadPlayableConfiguration(this.adventureService, dbId));
  }

  deleteAdventure(adventure : Adventure){
    this.isDeleting.set(true);
    this.selectedAdventure.set(adventure);
    this.childModal().show();
  }

  cancelCreateAdventure(adventure: Adventure){
    this.adventures.update(list => list.filter(c => c.id !== adventure.id));
    this.selectedAdventure.set(null);
  }

  /** Opens its details, or closes them when they are open. */
  selectAdventure(adventure: Adventure){
    this.selectedAdventure.update(selected => selected?.id === adventure.id ? null : adventure);
  }

  createAdventure(){
    const adventure = new Adventure(this.maximumId,`new adventure ${this.maximumId}`, '{}', true);
    this.adventures.update(list => [...list, adventure]);
    this.maximumId++;
    this.selectedAdventure.set(adventure);
    this.mustScrollToBottom = true;
  }

  acceptCreateAdventure(adventure: Adventure){
    this.refreshList();
    this.adventureService.createAdventure(adventure.name).subscribe({
      next: response => {
        adventure.dbId = response._id;
        adventure.dateTime = response.date;
        this.refreshList();
      },
      error: () => {
        // the element already left "creating" mode; put it back so the user can retry or cancel
        adventure.isNew = true;
        this.refreshList();
        this._toastr.error('The adventure could not be created. Please try again.', 'Create failed');
      }
    })
  }


  showChildModal(): void {
    this.childModal().show();
  }
 
  hideChildModal(): void {
    this.childModal().hide();
  }

  confirmDeleteAdventure(): void {
    this.childModal().hide();
    const selected = this.selectedAdventure();
    // only saved adventures (which have a dbId) show the delete button
    if(selected === null || selected.dbId === null){
      this.isDeleting.set(false);
      return;
    }
    this.adventureService.deleteAdventure(selected.dbId).subscribe({
      next: () => {
        this.adventures.update(list => list.filter(c => c.id !== selected.id));
        this.selectedAdventure.set(null);
        this.isDeleting.set(false);
      },
      error: () => {
        // keep the adventure in the list: it still exists on the server
        this.isDeleting.set(false);
        this._toastr.error('The adventure could not be deleted. Please try again.', 'Delete failed');
      }
    });
  }

  unselectDeleteAdventureModal(): void{
    if(this.isDeleting()){
      this.isDeleting.set(false);
    }
  }
 
  declineDeleteAdventure(): void { 

    this.childModal().hide();
    this.isDeleting.set(false);
  }

  editAdventureParameters(selectedAdventure : Adventure){
    this.selectedAdventure.set(selectedAdventure);
    if(selectedAdventure.dbId === null){
      return;
    }
    this.adventureService.getAdventure(selectedAdventure.dbId).subscribe({
      next: data => {
        this.selectedAdventure.set(new Adventure(selectedAdventure.id,data.name, data.configuration ? data.configuration : {} ,false,data.description,data._id , data.date));
      },
      error: () => this._toastr.error('The adventure details could not be loaded.', 'Error')
    });

  }

  scrollToBottom(): void {
    try {
        this.myScrollContainer().nativeElement.lastElementChild.scrollIntoView({ block: 'center' });
    } catch { /* the container is not rendered yet */ }                 
  }

}
