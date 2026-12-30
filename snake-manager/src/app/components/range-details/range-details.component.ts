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
import { containsTemplateUse, isEditableExpression } from 'src/app/utils';
import { fieldMoment } from 'src/app/models/engineVariables';
import { SectionContext } from '../section-parameters/section-context';
import { NumericValueComponent } from '../numeric-value/numeric-value.component';

/** The inputs that can hold a variable or a calculation. */
type Bound = 'fixed' | 'min' | 'max';
const CONTROL_NAMES = { fixed: 'inputFixed', min: 'inputMin', max: 'inputMax' } as const;

/** The controls this component adds to the `conditionalInput` group it receives, depending on the selected option. */
export interface RangeControls {
  inputFixed?: FormControl<number | null>;
  inputMin?: FormControl<number | null>;
  inputMax?: FormControl<number | null>;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, DropDownButtonComponent, NumberValidationMessagesComponent, TemplatedBadgeComponent, NumericValueComponent],
  selector: 'app-range-details',
  templateUrl: './range-details.component.html',
  styleUrls: ['./range-details.component.css']
})
export class RangeDetailsComponent {
  private _formBuilder = inject(NonNullableFormBuilder);
  private readonly context = inject(SectionContext, { optional: true });


 

  readonly events = input.required<Observable<boolean>>();
  readonly conditionalInput = input.required<FormGroup<RangeControls>>();
  readonly defaultSelection = input<eSelectButton | null>(null);
  readonly buttonOptionList = input.required<eSelectButton[]>();
  readonly key = input.required<string>();
  readonly valueName = input.required<string>();
  readonly rangeQuantity = input.required<Quantity>();
 
  /** Quantities are never negative. There is no maximum unless a parent passes one. */
  readonly min = input<number | null>(0);
  readonly max = input<number | null>(null);  
  readonly enableEdit = input<boolean | null>(true);
  readonly listQuantity = input<number>(0);

  enumSelectButton = eSelectButton;

  /** The quantity as saved when a bound comes from a template: it is shown read-only and kept unchanged. */
  readonly templatedValue = computed(() => {
    const quantity = this.rangeQuantity();
    return containsTemplateUse(quantity.templated) ? quantity.getSnakeParams() : null;
  });

  /** When the game reads the amounts of fruits and enemies. */
  readonly moment = fieldMoment('fruit_required');
  /** The variables and calculations of the inputs. */
  readonly expressions = signal<Partial<Record<Bound, unknown>>>({});
  /** Bumped on every load, so the value controls drop what was half built. */
  readonly revision = signal(0);

  /** An input's variable or calculation, or null when the author goes back to a number. */
  setExpression(bound: Bound, value: unknown): void {
    this.expressions.update(all => ({ ...all, [bound]: value ?? undefined }));
    const control = this.conditionalInput().controls[CONTROL_NAMES[bound]];
    if (value === null) {
      control?.enable();
    } else {
      control?.disable();
    }
    this.conditionalInput().markAsDirty();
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

  /** Removes the inputs, except those of the option given. */
  removeControls(except: eSelectButton | null = null){
    const conditionalInput = this.conditionalInput();
    if(except !== eSelectButton.Fixed){
      conditionalInput.removeControl('inputFixed');
    }
    if(except !== eSelectButton.Range){
      conditionalInput.removeControl('inputMin');
      conditionalInput.removeControl('inputMax');
    }
  }

  changeSelectedOption(option: eSelectButton){
    this.selectOption(option);
    this.conditionalInput().markAsDirty();
  }

  selectOption(option: eSelectButton){
    this.removeControls(option);
    switch(option){
      case eSelectButton.Fixed:
        this.createFixedValueForm();
        break;
      case eSelectButton.Range:
        this.createRangeValueForm();
        break;
    }
    for (const bound of ['fixed', 'min', 'max'] as const) {
      if (this.expressions()[bound] !== undefined) {
        this.conditionalInput().controls[CONTROL_NAMES[bound]]?.disable();
      }
    }
    this.selectedOption.set(option);
  }

  createFixedValueForm(){
    this.setInput('inputFixed', this.rangeQuantity().value1, this.fixedValueValidations);
  }

  createRangeValueForm(){
    this.setInput('inputMin', this.rangeQuantity().value1, this.minValueValidations);
    this.setInput('inputMax', this.rangeQuantity().value2, this.maxValueValidations);
  }

  /** Gives an input its value. An input already shown stays bound to its control, so that control is used again, never replaced. */
  private setInput(name: keyof RangeControls, value: number | null, validations: NumericValidationParameters){
    const control = this.conditionalInput().controls[name];
    if(control === undefined){
      this.conditionalInput().addControl(name, this._formBuilder.control<number | null>(value, validations.getReactiveFormValidators()));
      return;
    }
    control.reset(value);
    control.enable();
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
    // the quantity may not be in the model yet
    this.context?.draft?.keep(rangeQuantity);
    const { fixed, min, max } = this.expressions();
    rangeQuantity.fixed = undefined;
    rangeQuantity.templated = {};
    switch(this.selectedOption()){
      case  eSelectButton.Fixed:
        rangeQuantity.fixed = structuredClone(fixed);
        rangeQuantity.value1 = fixed === undefined ? this.fixedValue : null;
        rangeQuantity.value2 = rangeQuantity.value1;
        rangeQuantity.boardSync = false;
        break;
      case  eSelectButton.Range:
        rangeQuantity.value1 = min === undefined ? this.minValue : null;
        rangeQuantity.value2 = max === undefined ? this.maxValue : null;
        if(min !== undefined){
          rangeQuantity.templated['min'] = structuredClone(min);
        }
        if(max !== undefined){
          rangeQuantity.templated['max'] = structuredClone(max);
        }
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
    const rangeQuantity = this.rangeQuantity();
    const { min, max } = rangeQuantity.templated;
    const expressions: Partial<Record<Bound, unknown>> = {};
    for (const [bound, value] of [['fixed', rangeQuantity.fixed], ['min', min], ['max', max]] as const) {
      if (isEditableExpression(value)) {
        expressions[bound] = value;
      }
    }
    this.expressions.set(expressions);
    this.revision.update(n => n + 1);
    this.selectedOption.set(this.defaultSelection());
    if(expressions.fixed !== undefined){
      this.selectOption(eSelectButton.Fixed);
    }
    else if(expressions.min !== undefined || expressions.max !== undefined){
      this.selectOption(eSelectButton.Range);
    }
    else if(rangeQuantity.boardSync){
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
