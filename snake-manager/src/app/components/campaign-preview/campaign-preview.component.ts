import { Component, OnInit, Input, EventEmitter, Output } from '@angular/core';
import { Campaign} from '../../models/campaign'
import { CampaignService } from 'src/app/services/campaign.service';
import { NgIf, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';


@Component({
  imports: [NgIf, DatePipe, FormsModule],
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

  constructor(private _campaignService: CampaignService, private _toastr: ToastrService) { }

  ngOnInit(): void {
    
  }

  changeDescription(){
    // Apply to the campaign only once the server accepted it, so a failed save doesn't leave the UI showing unsaved values as saved
    const name = this.campaignName;
    const description = this.campaignDescription;
    const ready = this.publish;
    this._campaignService.updateCampaign(this.campaign.dbId, name, description, null, ready).subscribe({
      next: () => {
        this.campaign.name = name;
        this.campaign.description = description;
        this.campaign.ready = ready;
        this._changesMade = false;
      },
      error: () => this._toastr.error('Your changes could not be saved. Please try again.', 'Save failed')
    });
  }

  cancelDescription(){
    this._campaignDescription = this.campaign.description;
    this._campaignName = this.campaign.name;
    this._changesMade = false;
    this._publish = this.campaign.ready;
  }





}
