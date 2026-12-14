import { Component, OnInit, Input, OnDestroy } from '@angular/core';
import { Campaign } from '../../models/campaign';
import { GlobalCampaign } from 'src/app/models/globalCampaign';
import { CampaignGlobalParameters } from 'src/app/models/campaignGlobalParameters';
import { EventBusService } from 'src/app/services/event-bus.service';
import { SubSink } from 'subsink';
import { eEmitEvent } from 'src/app/enums/eEmitEvent';
import { CampaignService } from 'src/app/services/campaign.service';
import { Subject, BehaviorSubject} from 'rxjs';
import { EmitEvent } from 'src/app/models/EmitEvent';
import { ActivatedRoute} from '@angular/router';
import { switchMap } from 'rxjs/operators';
import { ToastrService } from 'ngx-toastr';
import { NgIf } from '@angular/common';
import { AccordionModule } from 'ngx-bootstrap/accordion';
import { CampaignPreviewComponent } from '../campaign-preview/campaign-preview.component';
import { JsonViewerComponent } from '../json-viewer/json-viewer.component';
import { MapEditorComponent } from '../map-editor/map-editor.component';


@Component({
  imports: [NgIf, AccordionModule, CampaignPreviewComponent, JsonViewerComponent, MapEditorComponent],
  selector: 'app-edit-campaign',
  templateUrl: './edit-campaign.component.html',
  styleUrls: ['./edit-campaign.component.css']
})



export class EditCampaignComponent implements OnInit, OnDestroy {

 campaign: Campaign;

  eventGenerateJson : BehaviorSubject<object> = new BehaviorSubject<object>({}); 
 // eventUpdateComplete: Subject<boolean> = new Subject<boolean>();

  susink = new SubSink();
  
   tabsInformation: Map<string,any> = new Map(
  [
    ['general', 
    { 
      active : true, 
      globalParameters : new CampaignGlobalParameters(), 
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

  _globalCampaign : GlobalCampaign = null;

  get globalCampaign(){
    if(this._globalCampaign ===  null){
      this._globalCampaign = new GlobalCampaign();
      this._globalCampaign.chargeConfiguration(this.campaign.details);
      this._globalCampaign.generalGlobalConfiguration = this.tabsInformation.get('general').globalParameters;
    }
    return this._globalCampaign;
  }

  constructor(private _eventBus: EventBusService,
    private _campaignService: CampaignService,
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
      switchMap((paramMap: any) => this._campaignService.getCampaign(paramMap.get('id')))
    ).subscribe({
      next: (data: any) => {
        this.campaign = new Campaign(0, data.name, data.configuration ? data.configuration : {} ,false,data.description,data._id , data.date)
        this._globalCampaign = null;   // force the getter to rebuild from the newly loaded campaign
        this.resetTabs();
        this.eventGenerateJson.next(this.globalCampaign.getSnakeParams());
      },
      error: () => this._toastr.error('The campaign could not be loaded.', 'Error')
    });
  }

  // Mutates in place: tabsArray holds references to the same objects as tabsInformation
  private resetTabs(){
    this.tabsInformation.forEach((tab, key) => {
      tab.active = key === 'general';
      tab.globalParameters = key === 'general' ? new CampaignGlobalParameters() : null;
    });
  }

  generateAndSaveJson(){
    if(!this.campaign){
      return;
    }
    var params = this.globalCampaign.getSnakeParams();
    this.eventGenerateJson.next(params);
    this._campaignService.updateCampaign(this.campaign.dbId,null,null,params).subscribe({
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
      selectedTabInfo.globalParameters = new CampaignGlobalParameters();
    }
    
    this.globalCampaign.generalGlobalConfiguration = this.tabsInformation.get('general').globalParameters;
    this.globalCampaign.desktopGlobalConfiguration = this.tabsInformation.get('desktop').globalParameters;
    this.globalCampaign.mobileGlobalConfiguration = this.tabsInformation.get('mobile').globalParameters;

  }

}
