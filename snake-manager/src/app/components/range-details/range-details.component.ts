import { Component, ChangeDetectionStrategy, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { eSelectButton } from 'src/app/enums/eSelectButon';
import { Quantity } from 'src/app/models/quantity';
import {  UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { NumericValidationParameters } from 'src/app/models/numericValidationParameters';
import { Observable } from 'rxjs';
import { NgSwitch, NgSwitchCase, NgSwitchDefault } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { DropDownButtonComponent } from '../drop-down-button/drop-down-button.component';
import { NumberValidationMessagesComponent } from '../number-validation-messages/number-validation-messages.component';


@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgSwitch, NgSwitchCase, NgSwitchDefault, ReactiveFormsModule, DropDownButtonComponent, NumberValidationMessagesComponent],
  selector: 'app-range-details',
  templateUrl: './range-details.component.html',
  styleUrls: ['./range-details.component.css']
})
export class RangeDetailsComponent {

 

  readonly events = input<Observable<boolean>>(undefined);
  readonly conditionalInput = input<UntypedFormGroup>(undefined);
  readonly defaultSelection = input<eSelectButton>(null);
  readonly buttonOptionList = input<eSelectButton[]>(undefined);
  readonly key = input<string>(undefined);
  readonly valueName = input<string>(undefined);
  readonly rangeQuantity = input.required<Quantity>();
 
  // No limits unless a parent passes them: a 0 here used to be bound to the HTML min/max validators.
  readonly min = input<number | null>(null); 
  readonly max = input<number | null>(null);  
  readonly enableEdit = input<boolean | null>(true);
  readonly listQuantity = input<number>(0);

 // @Input() defaultMin: number | null;
 // @Input() defaultMax: number | null;
 // @Input() defaultFixed: number | null;

  enumSelectButton = eSelectButton;

  private _minValueValidations :NumericValidationParameters = null;
  get minValueValidations(): NumericValidationParameters{ 
    if(this._minValueValidations === null) {
      this._minValueValidations = new NumericValidationParameters(`Min Value of ${this.valueName()}`,'inputMin',1,this.min(),this.max(),true, false);
    }
    return this._minValueValidations;
  }
  private _maxValueValidations: NumericValidationParameters = null;
  get maxValueValidations(): NumericValidationParameters{  
    if(this._maxValueValidations === null){
      this._maxValueValidations = new NumericValidationParameters(`Max Value of ${this.valueName()}`,'inputMax',1,this.min(),this.max(),true, false);
    }
    return this._maxValueValidations;
  }
  private _fixedValueValidations : NumericValidationParameters = null;
  get fixedValueValidations(): NumericValidationParameters{  
    if(this._fixedValueValidations ===  null){
      this._fixedValueValidations = new NumericValidationParameters(this.valueName(),'inputFixed',1,this.min(),this.max(),true );
    }
    return this._fixedValueValidations;
  }
   
  get minValue(): number | null{
    let returnValue =  this.conditionalInput().controls['inputMin'].value;
    return returnValue !==null ? parseInt(returnValue) : null;
  }
  get maxValue(): number | null{
    let returnValue =  this.conditionalInput().controls['inputMax'].value;;
    return returnValue !==null ? parseInt(returnValue) : null;
  }
  get fixedValue(): number | null{
    let returnValue =  this.conditionalInput().controls['inputFixed'].value;;
    return returnValue !==null ? parseInt(returnValue) : null;
  }
  readonly selectedOption = signal<eSelectButton>(undefined);

  constructor(private _formBuilder: UntypedFormBuilder) {
    // The order matters: the option list is applied before the quantity is loaded, as when the inputs were setters.
    effect(() => {
      const value = this.buttonOptionList();
      untracked(() => {
        const defaultSelection = this.defaultSelection();
        if(defaultSelection !== null && !value.find(x => this.selectedOption() === x)){
          this.selectOption(defaultSelection);
        }
      });
    });
    effect(() => {
      this.rangeQuantity();
      untracked(() => this.chargeControl());
    });
    // Follows the save/cancel events of the current input and unsubscribes when it changes or on destroy.
    effect(onCleanup => {
      const subscription = this.events().subscribe((save) => untracked(() => this.resolveSave(save)));
      onCleanup(() => subscription.unsubscribe());
    });
    inject(DestroyRef).onDestroy(() => this.removeControls());
  }

  removeControls(){
    const conditionalInput = this.conditionalInput();
    if(conditionalInput.contains('inputFixed')){
      conditionalInput.removeControl('inputFixed');
    }
    if(conditionalInput.contains('inputMin')){
      conditionalInput.removeControl('inputMin');
    }
    if(conditionalInput.contains('inputMax')){
      conditionalInput.removeControl('inputMax');
    }

  }

  changeSelectedOption(option: eSelectButton){
    this.selectOption(option);
    this.conditionalInput().markAsTouched();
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
    this.selectedOption.set(option);
 
  }

  createFixedValueForm(){
    let defaultValue = this.rangeQuantity().value1 !== null ? this.rangeQuantity().value1 : '';
    let inputFixed = this._formBuilder.control(defaultValue,this.fixedValueValidations.getReactiveFormValidators());
    this.conditionalInput().addControl('inputFixed',inputFixed);

  }

  createRangeValueForm(){
    let defaultMinValue = this.rangeQuantity().value1 !== null ? this.rangeQuantity().value1 : '';
    let inputMin = this._formBuilder.control(defaultMinValue, this.minValueValidations.getReactiveFormValidators());
    this.conditionalInput().addControl('inputMin',inputMin);
    let defaultMaxValue = this.rangeQuantity().value2 !== null ? this.rangeQuantity().value2 : '';
    let inputMax = this._formBuilder.control(defaultMaxValue,this.maxValueValidations.getReactiveFormValidators());
    this.conditionalInput().addControl('inputMax',inputMax);
  }

  resolveSave(value: boolean) {
    if(value){
      this.saveChanges();
    }else{
      this.chargeControl();
    }
  }

  saveChanges(){
    const rangeQuantity = this.rangeQuantity();
    switch(this.selectedOption()){
      case  eSelectButton.Fixed:
        rangeQuantity.value1 = this.fixedValue;
        rangeQuantity.value2 = this.fixedValue;
        rangeQuantity.boardSync = false;
        break;
      case  eSelectButton.Range:
        rangeQuantity.value1 = this.minValue;
        rangeQuantity.value2 = this.maxValue;
        rangeQuantity.boardSync = false;
        break;
      case  eSelectButton.None:
        rangeQuantity.value1 = 0;
        rangeQuantity.value2 = 0;
        rangeQuantity.boardSync = false;
        break;
      case  eSelectButton.Free:
        rangeQuantity.value1 = null;
        rangeQuantity.value2 = null;
        rangeQuantity.boardSync = false;
        break;
      case eSelectButton.BoardSync:
        rangeQuantity.value1 = this.listQuantity();
        rangeQuantity.value2 = this.listQuantity();
        rangeQuantity.boardSync = true;
        break;
    }
  }

  chargeControl(){
    const rangeQuantity = this.rangeQuantity();
    this.selectedOption.set(this.defaultSelection());
    if(rangeQuantity.boardSync){
      this.selectOption(eSelectButton.BoardSync);  
    }
    else if(rangeQuantity.value1 === 0   &&  rangeQuantity.value2 === 0)
    {
      this.selectOption(eSelectButton.None);
    }
    else if (rangeQuantity.value1 === null   &&  rangeQuantity.value2 === null)
    {
      this.selectOption(eSelectButton.Free); 
    } 
    else if(rangeQuantity.value1 !== null &&  rangeQuantity.value1 === rangeQuantity.value2)
    {
      this.selectOption(eSelectButton.Fixed); 
    } 
    else{
      this.selectOption(eSelectButton.Range);
      rangeQuantity.boardSync = false;
    }

  }
}
