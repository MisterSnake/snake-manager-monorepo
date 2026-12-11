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
import { mergeMap } from 'rxjs/operators';


@Component({
  standalone: false,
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
    private _activatedRoute: ActivatedRoute
    ) { 

  }

  ngOnDestroy(): void {
    this.susink.unsubscribe();
  } 

  ngOnInit(): void {
    this._activatedRoute.paramMap.pipe(mergeMap((paramMap: any) => {
        let id = paramMap.get('id');
        return this._campaignService.getCampaign(id)
      }
    )).subscribe( (data: any) => {
      this.campaign = new Campaign(0, data.name, data.configuration ? data.configuration : {} ,false,data.description,data._id , data.date)
      this.susink.sink= this._eventBus.on(eEmitEvent.updateJson, (x)=> this.generateAndSaveJson());
      var params = this.globalCampaign.getSnakeParams();
      this.eventGenerateJson.next(params); 
    });
  }

  generateAndSaveJson(){
    var params = this.globalCampaign.getSnakeParams();
    this.eventGenerateJson.next(params);
    this._campaignService.updateCampaign(this.campaign.dbId,null,null,params).subscribe( (x) => {
      //todo: change this for give feedback to the user 
      this._eventBus.emit( new EmitEvent(eEmitEvent.saveComplete, true));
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
