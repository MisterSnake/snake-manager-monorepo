import { Component, ChangeDetectionStrategy, effect, input, signal, untracked, inject } from '@angular/core';
import { OnDieParameters } from 'src/app/models/onDieParameters';
import { SectionParameters } from 'src/app/models/sectionParameters';
import { FormControl, FormGroup, NonNullableFormBuilder } from '@angular/forms';
import { Observable } from 'rxjs';
import { eSelectButton } from 'src/app/enums/eSelectButton';

import { ReactiveFormsModule } from '@angular/forms';
import { DropDownButtonComponent } from '../drop-down-button/drop-down-button.component';
import { MenuArtComponent } from '../menu-art/menu-art.component';

/** The checkboxes this component adds to the `inputsOnDie` group it receives. */
export interface OnDieControls {
  defineResetRequiredItemListCheckbox?: FormControl<boolean>;
  defineResetRequiredItemQuantitiesCheckbox?: FormControl<boolean>;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MenuArtComponent, ReactiveFormsModule, DropDownButtonComponent],
  selector: 'app-on-die-parameters',
  templateUrl: './on-die-parameters.component.html',
  styleUrls: ['./on-die-parameters.component.css']
})
export class OnDieParametersComponent {
  private _formBuilder = inject(NonNullableFormBuilder);


  readonly key = input.required<string>();
  readonly inputsOnDie = input.required<FormGroup<OnDieControls>>();
  readonly section = input.required<SectionParameters>();
  readonly events = input.required<Observable<boolean>>();

  buttonOptionList = [eSelectButton.No, eSelectButton.Yes]
  buttonsInitialOption = eSelectButton.No;
  readonly selectedOptionQuantities = signal<eSelectButton>(this.buttonsInitialOption);
  readonly selectedOptionList = signal<eSelectButton>(this.buttonsInitialOption);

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
      this.section();
      untracked(() => this.loadParameters());
    });
    // Follows the save/cancel events of the current input and unsubscribes when it changes or on destroy.
    effect(onCleanup => {
      const subscription = this.events().subscribe((save) => untracked(() => this.saveForm(save)));
      onCleanup(() => subscription.unsubscribe());
    });
  }

  changeOptionList(option: eSelectButton){
    this.selectedOptionList.set(option);
    this.inputsOnDie().markAsDirty();
  }

  changeOptionQuantities(option: eSelectButton){
    this.selectedOptionQuantities.set(option);
    this.inputsOnDie().markAsDirty();
  }



  loadParameters(){
    const onDie = this.section().onDieParameters;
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
    const section = this.section();
    const defineQuantities = this.defineResetRequiredItemQuantities();
    const defineList = this.defineResetRequiredItemList();
    // the section goes away with its last value, unless it holds actions, keys the editor does not model or templated
    // values (the section editor writes the actions after this)
    const onDieParameters = section.onDieParameters;
    if(!defineQuantities && !defineList && !(onDieParameters?.holdsMore ?? false)){
      section.onDieParameters = null;
      return;
    }
    // the loaded object is edited, not replaced, so it keeps those keys
    const onDie = section.onDieParameters ??= new OnDieParameters();
    onDie.resetRequiredItemsQuantity = defineQuantities ? this.selectedOptionQuantities() === eSelectButton.Yes : null;
    onDie.resetItemList = defineList ? this.selectedOptionList() === eSelectButton.Yes : null;
  }else{
    this.loadParameters();
  }
}


}
