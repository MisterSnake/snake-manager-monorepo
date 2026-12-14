import { Component, OnInit, Input } from '@angular/core';
import { CampaignGlobalParameters } from '../../models/campaignGlobalParameters'
import { Dimensions } from './../../models/dimesions';
import { NumericValidationParameters} from './../../models/numericValidationParameters'
import { EventBusService } from './../../services/event-bus.service';
import { eEmitEvent } from './../../enums/eEmitEvent';
import { EmitEvent } from './../../models/EmitEvent';
import { NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NumberValidationMessagesComponent } from '../number-validation-messages/number-validation-messages.component';
import { MaxDirective } from '../../directives/max.directive';
import { MinDirective } from '../../directives/min.directive';

@Component({
  imports: [NgIf, FormsModule, NumberValidationMessagesComponent, MaxDirective, MinDirective],
  selector: 'app-edit-campaign-parameters',
  templateUrl: './edit-campaign-parameters.component.html',
  styleUrls: ['./edit-campaign-parameters.component.css']
})
export class EditCampaignParametersComponent implements OnInit {

  @Input() globalParameters: CampaignGlobalParameters;
  @Input() isGeneral: boolean;
  @Input() title: string;
  @Input() description: string;
  @Input() key: string;

  winAtValidations = new NumericValidationParameters('WinAt','winAtInput',1,1,100);
  difficultyValidations = new NumericValidationParameters('Difficulty','difficultyInput',1,1,3);
  speedValidations = new NumericValidationParameters('Speed','speedInput',1,1,30);
  dimensionYValidations = new NumericValidationParameters('Dimension Y','inputDimensionY',1,15,100);
  dimensionXValidations = new NumericValidationParameters('Dimension X','inputDimensionX',1,15,100);

  _defineWinAt: boolean = false;
  _defineDifficulty: boolean = false;
  _defineSpeed: boolean = false;
  _defineDimensions: boolean = false;
  _difficulty : number= 1;
  _speed : number= 20;
  _dimensionX: number = 20;
  _dimensionY: number = 20;
  _winAt: number = 20;
  parametersEdited: boolean = false;
  

  get defineWinAt(){
    return this._defineWinAt;
  }
  get defineDifficulty(){
    return this._defineDifficulty;
  }
  get defineSpeed(){
    return this._defineSpeed;
  }
  get defineDimensions(){
    return this._defineDimensions;
  }
  get winAt(){
    return this._winAt;
  }
  get difficulty(){
    return this._difficulty;
  }
  get speed(){
    return this._speed;
  }
  get dimensionX(){
    return this._dimensionX;
  }
  get dimensionY(){
    return this._dimensionY;
  }


  set defineWinAt(value: boolean){
    this._defineWinAt = value;
    this.parametersEdited = true;
 }
  set defineDifficulty(value: boolean){
    this._defineDifficulty = value;
    this.parametersEdited = true;
 }
  set defineSpeed(value){
     this._defineSpeed = value;
     this.parametersEdited = true;
  }
  set defineDimensions(value){
     this._defineDimensions = value;
     this.parametersEdited = true;
  }
  set winAt(value){
    this._winAt = value;
    this.parametersEdited = true;
}
  set difficulty(value){
      this._difficulty = value;
      this.parametersEdited = true;
  }
  set speed(value){
      this._speed = value;
      this.parametersEdited = true;
  }
  set dimensionX(value){
      this._dimensionX = value;
      this.parametersEdited = true;
  }
  set dimensionY(value){
      this._dimensionY = value;
      this.parametersEdited = true;
  }


  constructor( private _eventBus : EventBusService) { }

  ngOnInit(): void {


  }

  saveChanges(){
    this.parametersEdited = false;
    this.globalParameters.winAt = this.defineWinAt ? this.winAt: null;
    this.globalParameters.difficulty = this.defineDifficulty ? this.difficulty: null;
    this.globalParameters.speed = this.defineSpeed ? this.speed: null;
    this.globalParameters.dimensions = this.defineDimensions ? new Dimensions(this.dimensionX,this.dimensionY) : null;
    this._eventBus.emit( new EmitEvent(eEmitEvent.updateJson, null));
  }

  cancelChanges(){
    this.parametersEdited = false;
    if(this.globalParameters.winAt == null){
      this._defineWinAt= false; 
    }else{
      this._defineWinAt = true;
      this._winAt = this.globalParameters.winAt;
    }
    if(this.globalParameters.difficulty == null){
      this._defineDifficulty = false; 
    }else{
      this._defineDifficulty = true;
      this._difficulty = this.globalParameters.difficulty;
    }
    if(this.globalParameters.speed == null){
      this._defineSpeed = false; 
    }else{
      this._defineSpeed = true;
      this._speed = this.globalParameters.speed;
    }
    if(this.globalParameters.dimensions == null){
      this._defineDimensions = false; 
    }else{
      this._defineDimensions = true;
      this._dimensionX= this.globalParameters.dimensions.x;
      this._dimensionX= this.globalParameters.dimensions.y;
    }
  }

  displayErrorObject(object: any): string {
    return Object.keys(object).reduce((acum,current) => acum+' , '+current);
  }

}
