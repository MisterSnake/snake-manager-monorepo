import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, signal } from '@angular/core';
import { Adventure } from '../../models/adventure';
import { GlobalAdventure } from 'src/app/models/globalAdventure';
import { AdventureGlobalParameters } from 'src/app/models/adventureGlobalParameters';
import { EventBusService } from 'src/app/services/event-bus.service';
import { SubSink } from 'subsink';
import { eEmitEvent } from 'src/app/enums/eEmitEvent';
import { AdventureService } from 'src/app/services/adventure.service';
import { Subject, BehaviorSubject} from 'rxjs';
import { EmitEvent } from 'src/app/models/EmitEvent';
import { ActivatedRoute} from '@angular/router';
import { switchMap } from 'rxjs/operators';
import { ToastrService } from 'ngx-toastr';
import { NgIf } from '@angular/common';
import { AccordionModule } from 'ngx-bootstrap/accordion';
import { AdventurePreviewComponent } from '../adventure-preview/adventure-preview.component';
import { JsonViewerComponent } from '../json-viewer/json-viewer.component';
import { MapEditorComponent } from '../map-editor/map-editor.component';


@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIf, AccordionModule, AdventurePreviewComponent, JsonViewerComponent, MapEditorComponent],
  selector: 'app-edit-adventure',
  templateUrl: './edit-adventure.component.html',
  styleUrls: ['./edit-adventure.component.css']
})



export class EditAdventureComponent implements OnInit, OnDestroy {

 readonly adventure = signal<Adventure>(null);

  eventGenerateJson : BehaviorSubject<object> = new BehaviorSubject<object>({}); 
  // Stable reference for the template: asObservable() would create a new one on every check.
  readonly eventGenerateJson$ = this.eventGenerateJson.asObservable();
 // eventUpdateComplete: Subject<boolean> = new Subject<boolean>();

  susink = new SubSink();
  
   tabsInformation: Map<string,any> = new Map(
  [
    ['general', 
    { 
      active : true, 
      globalParameters : new AdventureGlobalParameters(), 
      isGeneral: true, 
      title:'General Device',
      description:`General device configuration applies for all devices. 
      This configuration will be overwritten for specific device configurations and
      for the configurations of the different maps
      `
    }],
    ['desktop', 
    { active : false, 
      globalParameters : null, 
      isGeneral: false, 
      title:'Desktop',
      description:`Desktop configuration only will be applied if the user is using a computer and not a tablet or smartphone. 
      This configuration will be overwritten for the general and desktop configurations defined for each different map.
      `
    }], 
    ['mobile', 
    { active : false, 
      globalParameters : null, 
      isGeneral:false, 
      title:'Mobile',
      description:`Desktop configuration only will be applied if the user is using either a tablet or a smartphone. 
      This configuration will be overwritten for the general and mobile configurations defined for each different map.
      `
    }]
  ]);


  tabsArray : [string, any][]= Array.from(this.tabsInformation.entries());

  // Built once per loaded adventure (see ngOnInit), never lazily from a getter.
  readonly globalAdventure = signal<GlobalAdventure>(null);

  private buildGlobalAdventure(adventure: Adventure): GlobalAdventure {
    const global = new GlobalAdventure();
    global.chargeConfiguration(adventure.details);
    global.generalGlobalConfiguration = this.tabsInformation.get('general').globalParameters;
    return global;
  }

  constructor(private _eventBus: EventBusService,
    private _adventureService: AdventureService,
    private _activatedRoute: ActivatedRoute,
    private _toastr: ToastrService
    ) {

  }

  ngOnDestroy(): void {
    this.susink.unsubscribe();
  }

  ngOnInit(): void {
    // Registered once for the lifetime of the component, not once per route emission
    this.susink.sink = this._eventBus.on(eEmitEvent.updateJson, () => this.generateAndSaveJson());

    // switchMap drops an in-flight request when the id changes, so a slow response can't overwrite a newer one
    this.susink.sink = this._activatedRoute.paramMap.pipe(
      switchMap((paramMap: any) => this._adventureService.getAdventure(paramMap.get('id')))
    ).subscribe({
      next: (data: any) => {
        const adventure = new Adventure(0, data.name, data.configuration ? data.configuration : {} ,false,data.description,data._id , data.date);
        this.resetTabs();
        const global = this.buildGlobalAdventure(adventure);
        this.adventure.set(adventure);
        this.globalAdventure.set(global);
        this.eventGenerateJson.next(global.getSnakeParams());
      },
      error: () => this._toastr.error('The adventure could not be loaded.', 'Error')
    });
  }

  // Mutates in place: tabsArray holds references to the same objects as tabsInformation
  private resetTabs(){
    this.tabsInformation.forEach((tab, key) => {
      tab.active = key === 'general';
      tab.globalParameters = key === 'general' ? new AdventureGlobalParameters() : null;
    });
  }

  generateAndSaveJson(){
    const adventure = this.adventure();
    const global = this.globalAdventure();
    if(!adventure || !global){
      return;
    }
    var params = global.getSnakeParams();
    this.eventGenerateJson.next(params);
    this._adventureService.updateAdventure(adventure.dbId,null,null,params).subscribe({
      next: () => {
        this._eventBus.emit( new EmitEvent(eEmitEvent.saveComplete, true));
      },
      error: () => {
        // saveComplete is deliberately not emitted: the changes are not persisted
        this._toastr.error('Your changes could not be saved. Please try again.', 'Save failed');
      }
    });
  }

  setSelectedTab(selectedTab: string){

    this.tabsInformation.forEach(x => x.active = false);
    let selectedTabInfo = this.tabsInformation.get(selectedTab);
    selectedTabInfo.active = true;
    if(selectedTabInfo.globalParameters == null){
      selectedTabInfo.globalParameters = new AdventureGlobalParameters();
    }
    
    const global = this.globalAdventure();
    global.generalGlobalConfiguration = this.tabsInformation.get('general').globalParameters;
    global.desktopGlobalConfiguration = this.tabsInformation.get('desktop').globalParameters;
    global.mobileGlobalConfiguration = this.tabsInformation.get('mobile').globalParameters;

  }

}
