import { Component, OnInit, ViewChild, Output, EventEmitter, ElementRef, AfterViewChecked } from '@angular/core';
import { CampaignService } from '../../services/campaign.service';
import { Campaign } from '../../models/campaign';
import { EditCampaignComponent} from '../edit-campaign/edit-campaign.component';
import { CampaignListElementComponent} from '../campaign-list-element/campaign-list-element.component';
import { ModalDirective } from 'ngx-bootstrap/modal';
import { NgIf, NgFor } from '@angular/common';
import { ModalModule } from 'ngx-bootstrap/modal';
import { CampaignPreviewComponent } from '../campaign-preview/campaign-preview.component';
import { ToastrService } from 'ngx-toastr';



@Component({
  imports: [NgIf, NgFor, ModalModule, CampaignListElementComponent, CampaignPreviewComponent],
  selector: 'app-campaign-list',
  templateUrl: './campaign-list.component.html',
  styleUrls: ['./campaign-list.component.css']
})
export class CampaignListComponent implements OnInit, AfterViewChecked  {

  @ViewChild('scrollMe') private myScrollContainer: ElementRef;
  @ViewChild('childModal') childModal: ModalDirective;
  campaigns: Campaign[] = [];
  maximumId: number;
  editList : boolean = true;
  isDeleting : boolean = false;
  mustScrollToBottom: boolean = false;
  selectedCampaign: Campaign = null;

  get selectedCampaignName(){
    if(this.selectedCampaign !== null){
      return this.selectedCampaign.name;
    }
    return '';
  }  

  get enableAdd(): boolean{
    return this.campaigns.every(x => !x.isNew);
  }

  constructor( private campaignService: CampaignService, private _toastr: ToastrService) {
   
  }
  ngAfterViewChecked(): void {
    if(this.mustScrollToBottom){
      this.scrollToBottom();
      this.mustScrollToBottom = false;
    }
  }

  ngOnInit(): void {
  
    this.maximumId = 1;
    this.campaignService.getCapaigns().subscribe({
      next: (x) => {
        this.campaigns = this.getCampaignData(x);
        if(this.campaigns.length > 0){
          this.maximumId = this.campaigns.reduce((max, current )=> current.id > max.id ? current: max).id +1;
        }
      },
      error: () => this._toastr.error('The campaign list could not be loaded.', 'Error')
    });
  }

  private getCampaignData(data : any): Campaign[]{
    let id = 1;
    let response = data.map((data) => new Campaign(id++,data.name, data.configuration ? data.configuration : {} ,false,data.description,data._id , data.date, data.ready));
    return response;
  }

  deleteCampaign(campaign : Campaign){
    this.isDeleting = true;
    this.selectedCampaign = campaign;
    this.childModal.show();
  }

  cancelCreateCampaign(campaign: Campaign){
    this.campaigns = this.campaigns.filter(c => c.id !== this.selectedCampaign.id);
    this.selectedCampaign = null;
  }

  selectCampaign(campaign: Campaign){
    this.selectedCampaign = campaign;
  }

  createCampaign(){
    let campaign = new Campaign(this.maximumId,`new adventure ${this.maximumId}`, '{}', true);
    this.campaigns.push(campaign);
    this.maximumId++;
    this.selectedCampaign = campaign;
    this.mustScrollToBottom = true;
  }

  aceptCreateCampaign(campaign: Campaign){
    this.campaignService.createCampaign(campaign.name).subscribe({
      next: (response:any) => {
        campaign.dbId = response._id;
        campaign.dateTime = response.date;
      },
      error: () => {
        // the element already left "creating" mode; put it back so the user can retry or cancel
        campaign.isNew = true;
        this._toastr.error('The campaign could not be created. Please try again.', 'Create failed');
      }
    })
  }

  editCampaign(campaign){
    this.selectedCampaign =  campaign;
    this.editList = false;
  }


  showChildModal(): void {
    this.childModal.show();
  }
 
  hideChildModal(): void {
    this.childModal.hide();
  }

  confirmDeleteCampaign(): void {
    this.childModal.hide();
    this.campaignService.deleteCampaign(this.selectedCampaign.dbId).subscribe({
      next: () => {
        this.campaigns = this.campaigns.filter(c => c.id !== this.selectedCampaign.id);
        this.selectedCampaign = null;
        this.isDeleting = false;
      },
      error: () => {
        // keep the campaign in the list: it still exists on the server
        this.isDeleting = false;
        this._toastr.error('The campaign could not be deleted. Please try again.', 'Delete failed');
      }
    });
  }

  unselectDeleteCampaignModal(): void{
    if(this.isDeleting){
      this.isDeleting = false;
    }
  }
 
  declineDeleteCampaign(): void { 

    this.childModal.hide();
    this.isDeleting = false;
  }

  editCampaignParameters(selectedCampaign : Campaign){
    this.selectedCampaign = selectedCampaign;
    this.campaignService.getCampaign(selectedCampaign.dbId).subscribe({
      next: (data: any) => {
        this.selectedCampaign = new Campaign(selectedCampaign.id,data.name, data.configuration ? data.configuration : {} ,false,data.description,data._id , data.date);
      },
      error: () => this._toastr.error('The campaign details could not be loaded.', 'Error')
    });

  }

  scrollToBottom(): void {
    try {
        this.myScrollContainer.nativeElement.scrollTop = this.myScrollContainer.nativeElement.scrollHeight;
    } catch(err) { }                 
  }

}
