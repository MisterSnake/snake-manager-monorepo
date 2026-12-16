import { Component, ChangeDetectionStrategy, effect, input, signal, untracked, inject } from '@angular/core';
import { OnDieParameters } from 'src/app/models/onDieParameters';
import { MapParameters } from 'src/app/models/mapParameters';
import { FormControl, FormGroup, NonNullableFormBuilder } from '@angular/forms';
import { Observable } from 'rxjs';
import { eSelectButton } from 'src/app/enums/eSelectButton';

import { ReactiveFormsModule } from '@angular/forms';
import { DropDownButtonComponent } from '../drop-down-button/drop-down-button.component';

/** The checkboxes this component adds to the `inputsOnDie` group it receives. */
export interface OnDieControls {
  defineResetRequiredItemListCheckbox?: FormControl<boolean>;
  defineResetRequiredItemQuantitiesCheckbox?: FormControl<boolean>;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, DropDownButtonComponent],
  selector: 'app-on-die-parameters',
  templateUrl: './on-die-parameters.component.html',
  styleUrls: ['./on-die-parameters.component.css']
})
export class OnDieParametersComponent {
  private _formBuilder = inject(NonNullableFormBuilder);


  readonly key = input.required<string>();
  readonly inputsOnDie = input.required<FormGroup<OnDieControls>>();
  readonly mapParameters = input.required<MapParameters>();
  readonly events = input.required<Observable<boolean>>();

  buttonsOptionlist = [eSelectButton.No, eSelectButton.Yes]
  buttonsInitialOption = eSelectButton.No;
  readonly selectedOptionQuantities = signal<eSelectButton>(this.buttonsInitialOption);
  readonly selectedOptionList = signal<eSelectButton>(this.buttonsInitialOption);

   _onDieParameters: OnDieParameters | null = null;
   get onDieParameters(): OnDieParameters{
     if(this._onDieParameters === null){
       this._onDieParameters = new OnDieParameters();
       this.mapParameters().onDieParameters = this._onDieParameters;
     }
     return this._onDieParameters;
   }

   set onDieParameters(value:OnDieParameters | null ){
      this._onDieParameters = value;
      this.mapParameters().onDieParameters = this._onDieParameters;
  }

  private _defineResetRequiredItemListCheckbox : FormControl<boolean> | null = null;
  get defineResetRequiredItemListCheckbox(): FormControl<boolean>{
    if(this._defineResetRequiredItemListCheckbox === null){
     this._defineResetRequiredItemListCheckbox = this._formBuilder.control(false);
     this.inputsOnDie().addControl('defineResetRequiredItemListCheckbox',this._defineResetRequiredItemListCheckbox);
    }
    return this._defineResetRequiredItemListCheckbox;
  }

  // Mirrors of the checkbox controls, so the template reacts to them also when they change from code.
  readonly defineResetRequiredItemList = signal(false);
  readonly defineResetRequiredItemQuantities = signal(false);

  private setDefineResetRequiredItemList(value: boolean){
     this.defineResetRequiredItemListCheckbox.setValue(value);
     this.defineResetRequiredItemList.set(value);
  }


  private _defineResetRequiredItemQuantitiesCheckbox : FormControl<boolean> | null = null;
  get defineResetRequiredItemQuantitiesCheckbox(): FormControl<boolean>{
    if(this._defineResetRequiredItemQuantitiesCheckbox === null){
     this._defineResetRequiredItemQuantitiesCheckbox = this._formBuilder.control(false);
     this.inputsOnDie().addControl('defineResetRequiredItemQuantitiesCheckbox',this._defineResetRequiredItemQuantitiesCheckbox);
    }
    return this._defineResetRequiredItemQuantitiesCheckbox;
  }

  private setDefineResetRequiredItemQuantities(value: boolean){
     this.defineResetRequiredItemQuantitiesCheckbox.setValue(value);
     this.defineResetRequiredItemQuantities.set(value);
  }

  constructor() {
    // Reload the form whenever a different set of parameters is received.
    effect(() => {
      this.mapParameters();
      untracked(() => this.chargeParameters());
    });
    // Follows the save/cancel events of the current input and unsubscribes when it changes or on destroy.
    effect(onCleanup => {
      const subscription = this.events().subscribe((save) => untracked(() => this.saveForm(save)));
      onCleanup(() => subscription.unsubscribe());
    });
  }

  changeOptionList(option: eSelectButton){
    this.selectedOptionList.set(option);
    this.inputsOnDie().markAsTouched();
  }

  changeOptionQuantities(option: eSelectButton){
    this.selectedOptionQuantities.set(option);
    this.inputsOnDie().markAsTouched();
  }



  chargeParameters(){
    const onDie = this.mapParameters().onDieParameters;
    if(onDie !== null){
      if(onDie.resetItemList !== null){
        this.setDefineResetRequiredItemList(true);
        this.selectedOptionList.set(onDie.resetItemList ? eSelectButton.Yes: eSelectButton.No);
      }else{
        this.setDefineResetRequiredItemList(false);
        this.selectedOptionList.set(this.buttonsInitialOption);
      }

      if(onDie.resetRequiredItemsQuantity !== null){
        this.setDefineResetRequiredItemQuantities(true);
        this.selectedOptionQuantities.set(onDie.resetRequiredItemsQuantity ? eSelectButton.Yes: eSelectButton.No);
      }else{
        this.setDefineResetRequiredItemQuantities(false);
        this.selectedOptionQuantities.set(this.buttonsInitialOption);
      }
    }else{
      this.setDefineResetRequiredItemList(false);
      this.setDefineResetRequiredItemQuantities(false);
      this.selectedOptionList.set(this.buttonsInitialOption);
      this.selectedOptionQuantities.set(this.buttonsInitialOption);
    }
  }

saveForm(save: boolean){
  if(save){
    if(!this.defineResetRequiredItemQuantities() && !this.defineResetRequiredItemList()){
      this.onDieParameters = null;
      return;
    }
    if(this.defineResetRequiredItemQuantities()){
      this.onDieParameters.resetRequiredItemsQuantity = this.selectedOptionQuantities() === eSelectButton.Yes;
    }
    if(this.defineResetRequiredItemList()){
      this.onDieParameters.resetItemList = this.selectedOptionList() === eSelectButton.Yes;
    }
  }else{
    this.chargeParameters();
  }
}


}
