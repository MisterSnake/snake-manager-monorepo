import { Component, OnInit, Input, OnDestroy } from '@angular/core';
import { OnDieParameters } from 'src/app/models/onDieParameters';
import { MapParameters } from 'src/app/models/mapParameters';
import { UntypedFormGroup, UntypedFormBuilder, AbstractControl } from '@angular/forms';
import { Observable, Subscription } from 'rxjs';
import { eSelectButton } from 'src/app/enums/eSelectButon';
import { NgIf } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { DropDownButtonComponent } from '../drop-down-button/drop-down-button.component';

@Component({
  imports: [NgIf, ReactiveFormsModule, DropDownButtonComponent],
  selector: 'app-on-die-parameters',
  templateUrl: './on-die-parameters.component.html',
  styleUrls: ['./on-die-parameters.component.css']
})
export class OnDieParametersComponent implements OnInit, OnDestroy {

  @Input() key: string;
  @Input() inputsOnDie: UntypedFormGroup;
  _mapParameters : MapParameters;
  @Input() set mapParameters(value: MapParameters){
    this._mapParameters = value;
    this.chargeParameters();
  }
  get mapParameters(): MapParameters{
    return this._mapParameters;
  }
  @Input() events: Observable<boolean>;

  buttonsOptionlist = [eSelectButton.No, eSelectButton.Yes]
  buttonsInitialOption = eSelectButton.No;
  selectedOptionQuantities: eSelectButton;
  selectedOptionList: eSelectButton;

  private _eventsSubscription = new Subscription(); 

   _onDieParameters: OnDieParameters = null;
   get onDieParameters(): OnDieParameters{
     if(this._onDieParameters === null){
       this._onDieParameters = new OnDieParameters();
       this.mapParameters.onDieParameters = this._onDieParameters;
     }
     return this._onDieParameters;
   }

   set onDieParameters(value:OnDieParameters ){
      this._onDieParameters = value;
      this.mapParameters.onDieParameters = this._onDieParameters;
  }

  private _defineResetRequiredItemListCheckbox : AbstractControl = null;
  get defineResetRequiredItemListCheckbox(): AbstractControl{
    if(this._defineResetRequiredItemListCheckbox === null){
     this._defineResetRequiredItemListCheckbox = this._formBuilder.control(false);
     this.inputsOnDie.addControl('defineResetRequiredItemListCheckbox',this._defineResetRequiredItemListCheckbox);
    }
    return this._defineResetRequiredItemListCheckbox;
  }

  get defineResetRequiredItemList(): boolean{
    return this.defineResetRequiredItemListCheckbox.value;
  }

  set defineResetRequiredItemList(value: boolean){
     this.defineResetRequiredItemListCheckbox.setValue(value);
  }


  private _defineResetRequiredItemQuantitiesCheckbox : AbstractControl = null;
  get defineResetRequiredItemQuantitiesCheckbox(): AbstractControl{
    if(this._defineResetRequiredItemQuantitiesCheckbox === null){
     this._defineResetRequiredItemQuantitiesCheckbox = this._formBuilder.control(false);
     this.inputsOnDie.addControl('defineResetRequiredItemQuantitiesCheckbox',this._defineResetRequiredItemQuantitiesCheckbox);
    }
    return this._defineResetRequiredItemQuantitiesCheckbox;
  }

  get defineResetRequiredItemQuantities(): boolean{
    return this.defineResetRequiredItemQuantitiesCheckbox.value;
  }

  set defineResetRequiredItemQuantities(value: boolean){
     this.defineResetRequiredItemQuantitiesCheckbox.setValue(value);
  }

  constructor(private _formBuilder: UntypedFormBuilder) { }
  ngOnDestroy(): void {
    this._eventsSubscription.unsubscribe();
  }

  ngOnInit(): void {
    this._eventsSubscription = this.events.subscribe((save) => this.saveForm(save));
  }
  changeOptionList(option: eSelectButton){
    this.selectedOptionList = option;
    this.inputsOnDie.markAsTouched();
  }

  changeOptionQuantities(option: eSelectButton){
    this.selectedOptionQuantities =  option;
    this.inputsOnDie.markAsTouched();
  }



  chargeParameters(){
    if(this.mapParameters.onDieParameters !== null){
      if(this.mapParameters.onDieParameters.resetItemList !== null){
        this.defineResetRequiredItemList = true;
        this.selectedOptionList = this.mapParameters.onDieParameters.resetItemList ? eSelectButton.Yes: eSelectButton.No;
      }else{
        this.defineResetRequiredItemList = false;
        this.selectedOptionList = this.buttonsInitialOption;
      }

      if(this.mapParameters.onDieParameters.resetRequiredItemsQuantity !== null){
        this.defineResetRequiredItemQuantities = true;
        this.selectedOptionQuantities = this.mapParameters.onDieParameters.resetRequiredItemsQuantity ? eSelectButton.Yes: eSelectButton.No;
      }else{
        this.defineResetRequiredItemQuantities = false;
        this.selectedOptionQuantities = this.buttonsInitialOption;
      }
    }else{
      this.defineResetRequiredItemList = false;
      this.defineResetRequiredItemQuantities = false;
      this.selectedOptionList = this.buttonsInitialOption;
      this.selectedOptionQuantities = this.buttonsInitialOption;
    }
  }

saveForm(save){
  if(save){
    if(!this.defineResetRequiredItemQuantities && !this.defineResetRequiredItemList){
      this.onDieParameters = null;
      return;
    }
    if(this.defineResetRequiredItemQuantities){
      this.onDieParameters.resetRequiredItemsQuantity = this.selectedOptionQuantities === eSelectButton.Yes;
    }
    if(this.defineResetRequiredItemList){
      this.onDieParameters.resetItemList = this.selectedOptionList === eSelectButton.Yes;
    }
  }else{
    this.chargeParameters();
  }
}


}
