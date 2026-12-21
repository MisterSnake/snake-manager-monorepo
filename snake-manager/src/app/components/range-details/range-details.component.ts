import { Component, ChangeDetectionStrategy, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { eSelectButton } from 'src/app/enums/eSelectButton';
import { Quantity } from 'src/app/models/quantity';
import { FormControl, FormGroup, NonNullableFormBuilder } from '@angular/forms';
import { NumericValidationParameters } from 'src/app/models/numericValidationParameters';
import { Observable } from 'rxjs';

import { ReactiveFormsModule } from '@angular/forms';
import { DropDownButtonComponent } from '../drop-down-button/drop-down-button.component';
import { NumberValidationMessagesComponent } from '../number-validation-messages/number-validation-messages.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { hasKeys } from 'src/app/utils';

/** The controls this component adds to the `conditionalInput` group it receives, depending on the selected option. */
export interface RangeControls {
  inputFixed?: FormControl<number | null>;
  inputMin?: FormControl<number | null>;
  inputMax?: FormControl<number | null>;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, DropDownButtonComponent, NumberValidationMessagesComponent, TemplatedBadgeComponent],
  selector: 'app-range-details',
  templateUrl: './range-details.component.html',
  styleUrls: ['./range-details.component.css']
})
export class RangeDetailsComponent {
  private _formBuilder = inject(NonNullableFormBuilder);


 

  readonly events = input.required<Observable<boolean>>();
  readonly conditionalInput = input.required<FormGroup<RangeControls>>();
  readonly defaultSelection = input<eSelectButton | null>(null);
  readonly buttonOptionList = input.required<eSelectButton[]>();
  readonly key = input.required<string>();
  readonly valueName = input.required<string>();
  readonly rangeQuantity = input.required<Quantity>();
 
  // No limits unless a parent passes them: a 0 here used to be bound to the HTML min/max validators.
  readonly min = input<number | null>(null); 
  readonly max = input<number | null>(null);  
  readonly enableEdit = input<boolean | null>(true);
  readonly listQuantity = input<number>(0);

  enumSelectButton = eSelectButton;

  /** The quantity as saved when a bound comes from a template: it is shown read-only and kept unchanged. */
  readonly templatedValue = computed(() => {
    const quantity = this.rangeQuantity();
    return hasKeys(quantity.templated) && !this.cleared() ? quantity.getSnakeParams() : null;
  });
  /** True once the author clears a calculated bound: the quantity is chosen again, from not defined. */
  private readonly cleared = signal(false);

  clearKept(): void {
    this.cleared.set(true);
    this.selectOption(eSelectButton.Free);
    this.conditionalInput().markAsTouched();
  }

  private _minValueValidations :NumericValidationParameters | null = null;
  get minValueValidations(): NumericValidationParameters{ 
    if(this._minValueValidations === null) {
      this._minValueValidations = new NumericValidationParameters(`Min Value of ${this.valueName()}`,'inputMin',1,this.min(),this.max(),true, false);
    }
    return this._minValueValidations;
  }
  private _maxValueValidations: NumericValidationParameters | null = null;
  get maxValueValidations(): NumericValidationParameters{  
    if(this._maxValueValidations === null){
      this._maxValueValidations = new NumericValidationParameters(`Max Value of ${this.valueName()}`,'inputMax',1,this.min(),this.max(),true, false);
    }
    return this._maxValueValidations;
  }
  private _fixedValueValidations : NumericValidationParameters | null = null;
  get fixedValueValidations(): NumericValidationParameters{  
    if(this._fixedValueValidations ===  null){
      this._fixedValueValidations = new NumericValidationParameters(this.valueName(),'inputFixed',1,this.min(),this.max(),true );
    }
    return this._fixedValueValidations;
  }
   
  // The inputs are type="number", so their controls already hold a number or null.
  get minValue(): number | null{
    return this.conditionalInput().controls.inputMin?.value ?? null;
  }
  get maxValue(): number | null{
    return this.conditionalInput().controls.inputMax?.value ?? null;
  }
  get fixedValue(): number | null{
    return this.conditionalInput().controls.inputFixed?.value ?? null;
  }
  readonly selectedOption = signal<eSelectButton | null>(null);

  constructor() {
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
      untracked(() => this.loadControls());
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
    const defaultValue = this.rangeQuantity().value1;
    const inputFixed = this._formBuilder.control<number | null>(defaultValue,this.fixedValueValidations.getReactiveFormValidators());
    this.conditionalInput().addControl('inputFixed',inputFixed);

  }

  createRangeValueForm(){
    const defaultMinValue = this.rangeQuantity().value1;
    const inputMin = this._formBuilder.control<number | null>(defaultMinValue, this.minValueValidations.getReactiveFormValidators());
    this.conditionalInput().addControl('inputMin',inputMin);
    const defaultMaxValue = this.rangeQuantity().value2;
    const inputMax = this._formBuilder.control<number | null>(defaultMaxValue,this.maxValueValidations.getReactiveFormValidators());
    this.conditionalInput().addControl('inputMax',inputMax);
  }

  resolveSave(value: boolean) {
    if(value){
      this.saveChanges();
    }else{
      this.loadControls();
    }
  }

  saveChanges(){
    const rangeQuantity = this.rangeQuantity();
    if(this.templatedValue() !== null){
      return;
    }
    if(this.cleared()){
      rangeQuantity.templated = {};
      this.cleared.set(false);
    }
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

  loadControls(){
    this.cleared.set(false);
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
