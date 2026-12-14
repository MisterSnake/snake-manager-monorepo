import { Component, OnInit, Input, OnDestroy } from '@angular/core';
import {GlobalCampaign} from './../../models/globalCampaign'
import { EventBusService } from './../../services/event-bus.service';
import {SubSink} from 'subsink'
import { eEmitEvent } from './../../enums/eEmitEvent';
import { CampaignService } from 'src/app/services/campaign.service';
import { Subscription, Observable } from 'rxjs';
import { JsonPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatrixPrinter } from '../../pipes/matrix-printer.pipe';

@Component({
  imports: [JsonPipe, FormsModule, MatrixPrinter],
  selector: 'app-json-viewer',
  templateUrl: './json-viewer.component.html',
  styleUrls: ['./json-viewer.component.css']
})
export class JsonViewerComponent implements OnInit , OnDestroy{
 
   @Input() configuration : GlobalCampaign;
   @Input() events: Observable<object>;

   susink = new SubSink();

   private _eventSubscription: Subscription; 

   jsonText = {}; 

  constructor(private _EventBus: EventBusService, private _campaignService: CampaignService) { }
  ngOnDestroy(): void {
    //this.susink.unsubscribe();
    this._eventSubscription.unsubscribe();
  }

  ngOnInit(): void {
    this._eventSubscription = this.events.subscribe((x) => 
    {
      this.jsonText = x
    }
    );
   // this.susink.sink= this._EventBus.on(eEmitEvent.updateJson, (x)=> this.generateJsonText());
  }



}
