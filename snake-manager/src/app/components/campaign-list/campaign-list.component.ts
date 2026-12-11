import { Component, OnInit, ViewChild, Output, EventEmitter, ElementRef, AfterViewChecked } from '@angular/core';
import { CampaignService } from '../../services/campaign.service';
import { Campaign } from '../../models/campaign';
import { EditCampaignComponent} from '../edit-campaign/edit-campaign.component';
import { CampaignListElementComponent} from '../campaign-list-element/campaign-list-element.component';
import { ModalDirective } from 'ngx-bootstrap/modal';



@Component({
  standalone: false,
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

  constructor( private campaignService: CampaignService) {
   
  }
  ngAfterViewChecked(): void {
    if(this.mustScrollToBottom){
      this.scrollToBottom();
      this.mustScrollToBottom = false;
    }
  }

  ngOnInit(): void {
  
    this.campaignService.getCapaigns().subscribe((x) => 
      {
        this.campaigns = this.getCampaignData(x);
        if(this.campaigns.length > 0){
          this.maximumId = this.campaigns.reduce((max, current )=> current.id > max.id ? current: max).id +1;
        }else{
          this.maximumId = 1;
        }
      }
      );  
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
    this.campaignService.createCampaign(campaign.name).subscribe((response:any) => {
      campaign.dbId = response._id;
      campaign.dateTime = response.date;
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
    this.campaignService.deleteCampaign(this.selectedCampaign.dbId).subscribe((response) => {
      this.campaigns = this.campaigns.filter(c => c.id !== this.selectedCampaign.id);
      this.selectedCampaign = null;
      this.isDeleting = false;
    } );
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
    this.campaignService.getCampaign(selectedCampaign.dbId).subscribe( (data: any) => {
      this.selectedCampaign = new Campaign(selectedCampaign.id,data.name, data.configuration ? data.configuration : {} ,false,data.description,data._id , data.date);
    });

  }

  scrollToBottom(): void {
    try {
        this.myScrollContainer.nativeElement.scrollTop = this.myScrollContainer.nativeElement.scrollHeight;
    } catch(err) { }                 
  }

}
