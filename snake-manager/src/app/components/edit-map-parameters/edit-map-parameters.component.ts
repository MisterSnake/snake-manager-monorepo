import { Component, ChangeDetectionStrategy, effect, input, untracked } from '@angular/core';
import { UntypedFormGroup, UntypedFormControl, UntypedFormBuilder, UntypedFormArray, Validators } from '@angular/forms'
import { MapParameters } from 'src/app/models/mapParameters';
import { NumericValidationParameters } from 'src/app/models/numericValidationParameters';
import { Dimensions } from 'src/app/models/dimesions';
import { GlobalMap } from 'src/app/models/globalMap';
import { EventBusService } from 'src/app/services/event-bus.service';
import { EmitEvent } from 'src/app/models/EmitEvent';
import { eEmitEvent } from 'src/app/enums/eEmitEvent';
import { Subject } from 'rxjs';
import { EnemyDefinitions } from 'src/app/models/enemyDefinitions';
import { Quantity } from 'src/app/models/quantity';
import { eSelectButton } from 'src/app/enums/eSelectButon';
import { NgIf, NgFor } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { BoardComponent } from '../board/board.component';
import { EnemyQuantitiesComponent } from '../enemy-quantities/enemy-quantities.component';
import { OnDieParametersComponent } from '../on-die-parameters/on-die-parameters.component';
import { RangeDetailsComponent } from '../range-details/range-details.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIf, NgFor, ReactiveFormsModule, BoardComponent, EnemyQuantitiesComponent, OnDieParametersComponent, RangeDetailsComponent],
  selector: 'app-edit-map-parameters',
  templateUrl: './edit-map-parameters.component.html',
  styleUrls: ['./edit-map-parameters.component.css']
})
export class EditMapParametersComponent {

  readonly mapParameters = input.required<MapParameters>();
  readonly selectedMapName = input<string>(undefined);
  readonly isGeneral = input<boolean>(undefined);
  readonly title = input<string>(undefined);
  readonly description = input<string>(undefined);
  readonly key = input<string>(undefined);

  eventSave: Subject<boolean> = new Subject<boolean>(); 
  eventSync: Subject<boolean> = new Subject<boolean>();
  // Stable references for the template: asObservable() would create new ones on every check.
  readonly eventSave$ = this.eventSave.asObservable();
  readonly eventSync$ = this.eventSync.asObservable();

  enemyRequiredButtonOptionList = [eSelectButton.Fixed, eSelectButton.Range, eSelectButton.Free, eSelectButton.None]
  enemyRequiredDefaultOption = eSelectButton.Free;
  simultaneusFruitButtonOptionList = [eSelectButton.Fixed, eSelectButton.Range, eSelectButton.Free]
  simultaneusFruitDefaultOption = eSelectButton.Free;
  fruitRequiredButtonOptionList = [eSelectButton.Fixed, eSelectButton.Range, eSelectButton.Free]
  fruitRequiredDefaultOption = eSelectButton.Free;



  get defineSpeed() {
    return this.mapParameterForm.get('defineSpeedCheckbox').value;
  }
  set defineSpeed(value: boolean) {
    this.mapParameterForm.get('defineSpeedCheckbox').setValue(value);
  }

  get defineDimensions() {
    return this.mapParameterForm.get('defineDimensionsCheckbox')?.value;
  }
  set defineDimensions(value: boolean){
    this.mapParameterForm.get('defineDimensionsCheckbox').setValue(value);
  }

  get defineFruitRequired() {
    return this.mapParameterForm.get('defineFruitRequiredCheckbox')?.value;
  }
  set defineFruitRequired(value: boolean){
    this.mapParameterForm.get('defineFruitRequiredCheckbox').setValue(value);
  }
  get defineSimultaneusFruit() {
    return this.mapParameterForm.get('defineSimultaneusFruitCheckbox')?.value;
  }
  set defineSimultaneusFruit(value: boolean){
    this.mapParameterForm.get('defineSimultaneusFruitCheckbox').setValue(value);
  }

  get speed(){
    return this.conditionalSpeedInput.controls[0].value;
  }

  get enemyDefinitions(): EnemyDefinitions{
    if(this.mapParameters().enemyDefinitions === null){
      this.mapParameters().enemyDefinitions = new EnemyDefinitions();
    }
    return this.mapParameters().enemyDefinitions;
  }

  get fruitRequired(): Quantity{
    if(this.mapParameters().fruitRequired === null){
      this.mapParameters().fruitRequired = new Quantity();
    }
    return this.mapParameters().fruitRequired;
  }

  get simultaneusFruit(): Quantity{
    if(this.mapParameters().simultaneusFruit === null){
      this.mapParameters().simultaneusFruit = new Quantity();
    }
    return this.mapParameters().simultaneusFruit;
  }

  speedValidations = new NumericValidationParameters('Speed','speedInput',1,1,30);

  mapParameterForm = this._formBuilder.group(
    {
      defineSpeedCheckbox : [false],
      defineDimensionsCheckbox: [false],
      defineFruitRequiredCheckbox: [false],
      defineSimultaneusFruitCheckbox: [false],
      conditionalSpeedInput: this._formBuilder.array([]),
      conditionalInputEnemyQuantities: this._formBuilder.group({}),
      inputsOnDie: this._formBuilder.group({}),
      inputsBoard: this._formBuilder.group({})
    }
  );

  get conditionalSpeedInput() {
    return this.mapParameterForm.get('conditionalSpeedInput') as UntypedFormArray;
  }

  get conditionalInputEnemyQuantities() {
    return this.mapParameterForm.get('conditionalInputEnemyQuantities') as UntypedFormGroup;
  }

  get inputsOnDie(){ 
    return this.mapParameterForm.get('inputsOnDie') as UntypedFormGroup;
  }

  get inputsBoard(){ 
    return this.mapParameterForm.get('inputsBoard') as UntypedFormGroup;
  }

  private _fruitRequiredFormGroup : UntypedFormGroup = null;
  get fruitRequiredFormGroup(): UntypedFormGroup{
    if(this._fruitRequiredFormGroup === null){
     this._fruitRequiredFormGroup = this._formBuilder.group({});
     this.mapParameterForm.addControl('fruitRequiredGroup',this._fruitRequiredFormGroup);
    }
    return this._fruitRequiredFormGroup;
  }

  
  private _simultaneusFruitFormGroup : UntypedFormGroup = null;
  get simultaneusFruitFormGroup(): UntypedFormGroup{
    if(this._simultaneusFruitFormGroup === null){
     this._simultaneusFruitFormGroup = this._formBuilder.group({});
     this.mapParameterForm.addControl('simultaneusFruitGroup',this._simultaneusFruitFormGroup);
    }
    return this._simultaneusFruitFormGroup;
  }

activateSpeed(value = null){
  if(this.defineSpeed && this.conditionalSpeedInput.length === 0){
    const speedInput = this._formBuilder.control({value: 20, disabled: false});
    this.conditionalSpeedInput.push(speedInput);
  }
  if(value !== null){
    this.conditionalSpeedInput.controls[0].setValue(value);
  }
}

  activateDefineFruitRequired(){}

  constructor(private _formBuilder: UntypedFormBuilder, private _eventBus : EventBusService) {
    // Reload the form whenever a different set of parameters is received.
    effect(() => {
      this.mapParameters();
      untracked(() => this.chargeParameters());
    });
  }

  chargeParameters(){
    if(this.mapParameters().gameSpeed !== null){
      this.defineSpeed = true;
      this.activateSpeed(this.mapParameters().gameSpeed);
    }else{
      this.defineSpeed = false;
      this.conditionalSpeedInput.clear();
    }
    if(this.mapParameters().fruitRequired !== null){
      this.defineFruitRequired = true;
    }else{
      this.defineFruitRequired = false;
    }
    if(this.mapParameters().simultaneusFruit !== null){
      this.defineSimultaneusFruit = true;
    }else{
      this.defineSimultaneusFruit = false;
    }
  }

  cancelChanges(){
    this.eventSave.next(false);
    this.chargeParameters();
    this.mapParameterForm.reset(this.mapParameterForm.value);
  }

  saveChanges(){
    this.eventSave.next(true);
    if(this.defineSpeed){
      this.mapParameters().gameSpeed = this.speed;
    }else{
      this.mapParameters().gameSpeed = null;
    }
    if(!this.defineFruitRequired){
      this.mapParameters().fruitRequired = null
    }
    if(!this.defineSimultaneusFruit){
      this.mapParameters().simultaneusFruit = null
    }
    this.mapParameterForm.reset(this.mapParameterForm.value);
    this._eventBus.emit( new EmitEvent(eEmitEvent.updateJson, null));
  }

  syncEnemyQuantities(activate: boolean){

    this.eventSync.next(activate);
  } 

}
