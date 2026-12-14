import { Component, OnInit, Input, Output, EventEmitter } from '@angular/core';
import { Campaign } from 'src/app/models/campaign';
import { NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

@Component({
  imports: [NgIf, FormsModule, RouterLink],
  selector: 'app-campaign-list-element',
  templateUrl: './campaign-list-element.component.html',
  styleUrls: ['./campaign-list-element.component.css']
})
export class CampaignListElementComponent implements OnInit {

  @Input() campaign: Campaign;
  @Input() isDeleting: boolean;
  @Input() isCreating: boolean;
  @Input() isSelected: boolean;
  @Output() deleteCampaignEvent: EventEmitter<Campaign> = new EventEmitter();
  @Output() selectCampaignEvent: EventEmitter<Campaign> = new EventEmitter();
  @Output() cancelCreateCampaignEvent: EventEmitter<Campaign> = new EventEmitter();
  @Output() aceptCreateCampaignEvent: EventEmitter<Campaign> = new EventEmitter();
  @Output() editCampaignEvent: EventEmitter<Campaign> = new EventEmitter();

  constructor() { 
    
  }

  ngOnInit(): void {
   
  }

  deleteCampaign(){
    this.deleteCampaignEvent.emit(this.campaign);
  }

  selectCampaign(){
    this.selectCampaignEvent.emit(this.campaign);
  }

  editCampaign(){
    this.editCampaignEvent.emit(this.campaign);
  }

  cancelCreateCampaign(){
    this.cancelCreateCampaignEvent.emit();
  }

  aceptName(){
    this.campaign.isNew = false;
    this.aceptCreateCampaignEvent.emit(this.campaign);
  }



}
