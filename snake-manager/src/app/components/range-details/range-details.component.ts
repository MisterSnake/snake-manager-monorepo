import { Component, OnInit, Input, OnDestroy } from '@angular/core';
import { eSelectButton } from 'src/app/enums/eSelectButon';
import { Quantity } from 'src/app/models/quantity';
import {  UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { NumericValidationParameters } from 'src/app/models/numericValidationParameters';
import { Observable, Subscription } from 'rxjs';
import { NgSwitch, NgSwitchCase, NgSwitchDefault } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { DropDownButtonComponent } from '../drop-down-button/drop-down-button.component';
import { NumberValidationMessagesComponent } from '../number-validation-messages/number-validation-messages.component';


@Component({
  imports: [NgSwitch, NgSwitchCase, NgSwitchDefault, ReactiveFormsModule, DropDownButtonComponent, NumberValidationMessagesComponent],
  selector: 'app-range-details',
  templateUrl: './range-details.component.html',
  styleUrls: ['./range-details.component.css']
})
export class RangeDetailsComponent implements OnInit, OnDestroy {

 

  @Input() events: Observable<boolean>;
  @Input() conditionalInput: UntypedFormGroup;
  @Input() defaultSelection: eSelectButton = null;
  private _buttonOptionList : eSelectButton[];
  @Input() set buttonOptionList(value: eSelectButton[]){
    if(this.defaultSelection !== null && !value.find(x => this.selectedOption === x)){
      this.selectOption(this.defaultSelection);
    }
    this._buttonOptionList = value;
  }
  get buttonOptionList() : eSelectButton[]{
    return this._buttonOptionList;
  };
  @Input() key: string;
  @Input() valueName: string;
  _rangeQuantity: Quantity;
  @Input() set rangeQuantity(value: Quantity){
    this._rangeQuantity = value;
    this.chargeControl();
  }
  get rangeQuantity(): Quantity{
    return this._rangeQuantity;
  }
 
  @Input() min: number | null = 0; 
  @Input() max: number | null = 0;  
  @Input() enableEdit : boolean | null = true;
  @Input() listQuantity : number = 0;

 // @Input() defaultMin: number | null;
 // @Input() defaultMax: number | null;
 // @Input() defaultFixed: number | null;

  private _eventsSubscription : Subscription;

  enumSelectButton = eSelectButton;

  private _minValueValidations :NumericValidationParameters = null;
  get minValueValidations(): NumericValidationParameters{ 
    if(this._minValueValidations === null) {
      this._minValueValidations = new NumericValidationParameters(`Min Value of ${this.valueName}`,'inputMin',1,this.min,this.max,true, false);
    }
    return this._minValueValidations;
  }
  private _maxValueValidations: NumericValidationParameters = null;
  get maxValueValidations(): NumericValidationParameters{  
    if(this._maxValueValidations === null){
      this._maxValueValidations = new NumericValidationParameters(`Max Value of ${this.valueName}`,'inputMax',1,this.min,this.max,true, false);
    }
    return this._maxValueValidations;
  }
  private _fixedValueValidations : NumericValidationParameters = null;
  get fixedValueValidations(): NumericValidationParameters{  
    if(this._fixedValueValidations ===  null){
      this._fixedValueValidations = new NumericValidationParameters(this.valueName,'inputFixed',1,this.min,this.max,true );
    }
    return this._fixedValueValidations;
  }
   
  get minValue(): number | null{
    let returnValue =  this.conditionalInput.controls['inputMin'].value;
    return returnValue !==null ? parseInt(returnValue) : null;
  }
  get maxValue(): number | null{
    let returnValue =  this.conditionalInput.controls['inputMax'].value;;
    return returnValue !==null ? parseInt(returnValue) : null;
  }
  get fixedValue(): number | null{
    let returnValue =  this.conditionalInput.controls['inputFixed'].value;;
    return returnValue !==null ? parseInt(returnValue) : null;
  }
  selectedOption : eSelectButton;

  constructor(private _formBuilder: UntypedFormBuilder) { }


  ngOnInit(): void {
    //this.chargeControl();
    this._eventsSubscription = this.events.subscribe((save) => this.resolveSave(save));
  }

  ngOnDestroy(): void {
    this.removeControls();
    this._eventsSubscription.unsubscribe();
  }

  removeControls(){
    if(this.conditionalInput.contains('inputFixed')){
      this.conditionalInput.removeControl('inputFixed');
    }
    if(this.conditionalInput.contains('inputMin')){
      this.conditionalInput.removeControl('inputMin');
    }
    if(this.conditionalInput.contains('inputMax')){
      this.conditionalInput.removeControl('inputMax');
    }

  }

  changeSelectedOption(option: eSelectButton){
    this.selectOption(option);
    this.conditionalInput.markAsTouched();
  }

  selectOption(option: eSelectButton){
    this.removeControls();
    switch(option){
      case eSelectButton.Fixed:
        this.createFixedValueForm();
        break;
      case eSelectButton.Range:
        this.createRangeValueForm();
        break;
    }
    this.selectedOption = option;
 
  }

  createFixedValueForm(){
    let defaultValue = this.rangeQuantity.value1 !== null ? this.rangeQuantity.value1 : '';
    let inputFixed = this._formBuilder.control(defaultValue,this.fixedValueValidations.getReactiveFormValidators());
    this.conditionalInput.addControl('inputFixed',inputFixed);

  }

  createRangeValueForm(){
    let defaultMinValue = this.rangeQuantity.value1 !== null ? this.rangeQuantity.value1 : '';
    let inputMin = this._formBuilder.control(defaultMinValue, this.minValueValidations.getReactiveFormValidators());
    this.conditionalInput.addControl('inputMin',inputMin);
    let defaultMaxValue = this.rangeQuantity.value2 !== null ? this.rangeQuantity.value2 : '';
    let inputMax = this._formBuilder.control(defaultMaxValue,this.maxValueValidations.getReactiveFormValidators());
    this.conditionalInput.addControl('inputMax',inputMax);
  }

  resolveSave(value: boolean) {
    if(value){
      this.saveChanges();
    }else{
      this.chargeControl();
    }
  }

  saveChanges(){
    switch(this.selectedOption){
      case  eSelectButton.Fixed:
        this.rangeQuantity.value1 = this.fixedValue;
        this.rangeQuantity.value2 = this.fixedValue;
        this.rangeQuantity.boardSync = false;
        break;
      case  eSelectButton.Range:
        this.rangeQuantity.value1 = this.minValue;
        this.rangeQuantity.value2 = this.maxValue;
        this.rangeQuantity.boardSync = false;
        break;
      case  eSelectButton.None:
        this.rangeQuantity.value1 = 0;
        this.rangeQuantity.value2 = 0;
        this.rangeQuantity.boardSync = false;
        break;
      case  eSelectButton.Free:
        this.rangeQuantity.value1 = null;
        this.rangeQuantity.value2 = null;
        this.rangeQuantity.boardSync = false;
        break;
      case eSelectButton.BoardSync:
        this.rangeQuantity.value1 = this.listQuantity;
        this.rangeQuantity.value2 = this.listQuantity;
        this.rangeQuantity.boardSync = true;
        break;
    }
  }

  chargeControl(){
    this.selectedOption = this.defaultSelection; 
    if(this.rangeQuantity.boardSync){
      this.selectOption(eSelectButton.BoardSync);  
    }
    else if(this.rangeQuantity.value1 === 0   &&  this.rangeQuantity.value2 === 0)
    {
      this.selectOption(eSelectButton.None);
    }
    else if (this.rangeQuantity.value1 === null   &&  this.rangeQuantity.value2 === null)
    {
      this.selectOption(eSelectButton.Free); 
    } 
    else if(this.rangeQuantity.value1 !== null &&  this.rangeQuantity.value1 === this.rangeQuantity.value2)
    {
      this.selectOption(eSelectButton.Fixed); 
    } 
    else{
      this.selectOption(eSelectButton.Range);
      this.rangeQuantity.boardSync = false;
    }

  }
}
