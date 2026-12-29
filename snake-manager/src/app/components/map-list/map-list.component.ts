import { Component, ChangeDetectionStrategy, computed, effect, input, linkedSignal, output, signal, viewChild, inject } from '@angular/core';
import { GlobalAdventure } from '../../models/globalAdventure';
import { GlobalMap } from 'src/app/models/globalMap';
import { ModalDirective } from 'ngx-bootstrap/modal';
import { EventBusService } from 'src/app/services/event-bus.service';
import { EmitEvent } from 'src/app/models/EmitEvent';
import { eEmitEvent } from 'src/app/enums/eEmitEvent';
import { AdventureContext, UnsavedSection } from 'src/app/variables/adventure-context';

import { ModalModule } from 'ngx-bootstrap/modal';
import { MapListElementComponent } from '../map-list-element/map-list-element.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ModalModule, MapListElementComponent],
  selector: 'app-map-list',
  templateUrl: './map-list.component.html',
  styleUrls: ['./map-list.component.css']
})
export class MapListComponent {
  private _eventBus = inject(EventBusService);
  private readonly adventure = inject(AdventureContext, { optional: true });


  readonly globalAdventure = input.required<GlobalAdventure>();

  readonly eventFinishCreateMap = output<boolean>();
  /** null: no map selected (while a new one is being named, or after a delete). */
  readonly eventSelectMap = output<GlobalMap | null>();
  readonly testMapEvent = output<GlobalMap>();
  /** True while a map is being created, deleted or reordered. */
  readonly busyChange = output<boolean>();

  // Both restart from the adventure whenever a different one is received.
  private readonly mapIndex = linkedSignal(() => {
    const global = this.globalAdventure();
    if(global.mapList === null ){
      global.mapList = [];
    }
    return global.mapList.map(x => x.id).reduce((currentMax,currentValue) => currentValue > currentMax? currentValue: currentMax,0) + 1;
  });
  readonly maps = linkedSignal<GlobalMap[]>(() => [...(this.globalAdventure().mapList ?? [])]);

  /** The same map of a reloaded adventure, or none when it is not there. */
  readonly selectedMap = linkedSignal<GlobalAdventure, GlobalMap | null>({
    source: () => this.globalAdventure(),
    computation: (global, previous) => {
      const id = previous?.value?.editorId;
      return global.mapList?.find(map => map.editorId === id) ?? null;
    }
  });
  /** The map the delete dialog asks about. */
  readonly mapToDelete = signal<GlobalMap | null>(null);
  readonly isDeleting = signal(false);
  readonly isCreating = signal(false);
  readonly enableAdd = signal(true);
  readonly isSorting = signal(false);
  readonly disableSort = signal(false);

  readonly mapToDeleteName = computed(() => this.mapToDelete()?.mapName ?? '');
  /** The sections of the selected map with edits that are not saved. */
  private readonly unsavedMapSections = computed((): readonly UnsavedSection[] => this.adventure?.unsavedSections().filter(section => section.map) ?? []);
  readonly lostSections = computed(() => this.unsavedMapSections().map(section => section.label).join(', '));
  readonly testBlocked = computed(() => this.adventure?.testBlocked() ?? null);

  readonly childModal = viewChild.required<ModalDirective>('childModalMap');
  private readonly busy = computed(() => this.isCreating() || this.isDeleting() || this.isSorting());

  constructor() {
    effect(() => this.busyChange.emit(this.busy()));
  }

  selectMap(map: GlobalMap){
    if(map === this.selectedMap()){
      return;
    }
    this.leaveSelectedMap(() => {
      this.selectedMap.set(map);
      this.eventSelectMap.emit(map);
    });
  }

  /** Runs `proceed`, which leaves the selected map, asking first when that would discard changes of it. */
  private leaveSelectedMap(proceed: () => void){
    const unsaved = this.unsavedMapSections();
    if(this.adventure === null || unsaved.length === 0){
      proceed();
      return;
    }
    void this.adventure.confirmDiscard(unsaved).then(discard => {
      if(discard){
        unsaved.forEach(section => section.revert());
        proceed();
      }
    });
  }

  createMap(){
    this.leaveSelectedMap(() => this.addMap());
  }

  private addMap(){
    this.enableAdd.set(false);
    this.isCreating.set(true);
    this.disableSort.set(true);
    const id = this.mapIndex();
    this.mapIndex.set(id + 1);
    const newMap = new GlobalMap(id);
    this.selectedMap.set(newMap);
    const global = this.globalAdventure();
    const mapList = global.mapList ??= [];
    mapList.push(newMap);
    this.maps.set([...mapList]);
    this.eventSelectMap.emit(null);
    
  }

  finishCreateMap(){
    this.enableAdd.set(true);
    this.disableSort.set(false);
    this.isCreating.set(false);
    this.eventSelectMap.emit(this.selectedMap());
    this._eventBus.emit( new EmitEvent(eEmitEvent.updateJson, null));
  }

  cancelCreateMap(){
    const selectedId = this.selectedMap()?.id;
    const global = this.globalAdventure();
    global.mapList = (global.mapList ?? []).filter( x => selectedId !== x.id);
    this.maps.set([...global.mapList]);
    this.enableAdd.set(true);
    this.disableSort.set(false);
    this.isCreating.set(false);
    this.selectedMap.set(null);
  }

  deleteMap(map: GlobalMap){
    this.isDeleting.set(true);
    this.enableAdd.set(false);
    this.disableSort.set(true);
    this.mapToDelete.set(map);
    this.childModal().show();
  }

  confirmDeleteMap(){
    const deleted = this.mapToDelete();
    const global = this.globalAdventure();
    global.mapList = (global.mapList ?? []).filter( x => x !== deleted);
    this.maps.set([...global.mapList]);
    this.selectedMap.set(null);
    this.eventSelectMap.emit(null);
    this.enableAdd.set(true);
    this.isDeleting.set(false);
    this.disableSort.set(false);
    this.childModal().hide();
    this._eventBus.emit( new EmitEvent(eEmitEvent.updateJson, null));
  }


  declineDeleteMap(){
    this.childModal().hide();
    this.isDeleting.set(false);
    this.disableSort.set(false);
  }


  unselectDeleteMapModal(){
    if(this.isDeleting()){
      this.isDeleting.set(false);
    }
    this.disableSort.set(false);
    this.enableAdd.set(true);
  }

  changeMapOrder(fromId: number, toId: number){
    //this.selectedMap = null;
    const maps = this.maps();
    const toIndex = maps.findIndex(x => x.id === toId)
    const fromElement = maps.find(x => x.id === fromId)
    if(fromElement === undefined){
      return;
    }
    const sorted = maps.filter(x => x.id !== fromElement.id);
    sorted.splice(toIndex, 0, fromElement);
    this.maps.set(sorted);
    this.isSorting.set(true);
    this.enableAdd.set(false);
  }

  saveSort(){
    this.globalAdventure().mapList = [...this.maps()];
    this._eventBus.emit( new EmitEvent(eEmitEvent.updateJson, null));
    this.isSorting.set(false);
    this.enableAdd.set(true);
  }

  cancelSort(){
    this.maps.set([...(this.globalAdventure().mapList ?? [])]);
    this.isSorting.set(false);
    this.enableAdd.set(true);
  }
}
