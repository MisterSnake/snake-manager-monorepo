import { Component, OnInit, Input, EventEmitter, Output } from '@angular/core';
import { Campaign} from '../../models/campaign'
import { CampaignService } from 'src/app/services/campaign.service';


@Component({
  standalone: false,
  selector: 'app-campaign-preview',
  templateUrl: './campaign-preview.component.html',
  styleUrls: ['./campaign-preview.component.css']
})



export class CampaignPreviewComponent implements OnInit {

  private _campaign: Campaign;
  editingCampaign: boolean = false;

  @Input() set campaign(value){
    this._campaign = value;
    this._campaignDescription = this.campaign.description;
    this._campaignName = this.campaign.name;
    this._changesMade = false;
    this._publish = this.campaign.ready;
    this.editingCampaign =false;
  }

  @Output() editCampaignEvent: EventEmitter<Campaign> = new EventEmitter();

  get campaign(){
    return this._campaign;
  }

   _campaignName: string;
   get campaignName(){
     return this._campaignName;
   }

   set campaignName(value: string){
      this._campaignName = value;
      this._changesMade = true;
   } 


  _campaignDescription:string;
  get campaignDescription(){
    return this._campaignDescription;
  }

  set campaignDescription(value){
    this._campaignDescription = value;
    this._changesMade = true;
  }

  _publish: boolean;
  get publish(){
    return this._publish;
  }
  set publish(value: boolean){
    this._publish = value;
    this._changesMade = true;
  }


  private _changesMade : boolean = false;
  get changesMade(){
    return this._changesMade;
  } 

  constructor(private _campaignService: CampaignService) { }

  ngOnInit(): void {
    
  }

  changeDescription(){
    this.campaign.description = this.campaignDescription; 
    this.campaign.name = this.campaignName; 
    this.campaign.ready = this.publish;
    this._campaignService.updateCampaign(this.campaign.dbId,this.campaign.name,this.campaign.description,null, this.publish).subscribe((x) => this._changesMade = false);
  }

  cancelDescription(){
    this._campaignDescription = this.campaign.description;
    this._campaignName = this.campaign.name;
    this._changesMade = false;
    this._publish = this.campaign.ready;
  }





}
