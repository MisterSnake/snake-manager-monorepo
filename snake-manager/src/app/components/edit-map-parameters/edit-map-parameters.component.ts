import { Component, ChangeDetectionStrategy, effect, input, untracked, inject } from '@angular/core';
import { FormArray, FormControl, FormGroup, NonNullableFormBuilder } from '@angular/forms'
import { MapParameters } from 'src/app/models/mapParameters';
import { NumericValidationParameters } from 'src/app/models/numericValidationParameters';
import { Dimensions } from 'src/app/models/dimensions';
import { GlobalMap } from 'src/app/models/globalMap';
import { EventBusService } from 'src/app/services/event-bus.service';
import { EmitEvent } from 'src/app/models/EmitEvent';
import { eEmitEvent } from 'src/app/enums/eEmitEvent';
import { Subject } from 'rxjs';
import { EnemyDefinitions } from 'src/app/models/enemyDefinitions';
import { Quantity } from 'src/app/models/quantity';
import { eSelectButton } from 'src/app/enums/eSelectButton';
import { ReactiveFormsModule } from '@angular/forms';
import { BoardComponent, BoardControls } from '../board/board.component';
import { EnemyQuantitiesComponent, EnemyQuantitiesControls } from '../enemy-quantities/enemy-quantities.component';
import { OnDieControls, OnDieParametersComponent } from '../on-die-parameters/on-die-parameters.component';
import { RangeControls, RangeDetailsComponent } from '../range-details/range-details.component';

/**
 * The map parameters form. The child groups start empty and each child component adds its own controls to them;
 * the two fruit groups are only created when the template first asks for them.
 */
export interface MapParameterControls {
  defineSpeedCheckbox: FormControl<boolean>;
  defineDimensionsCheckbox: FormControl<boolean>;
  defineFruitRequiredCheckbox: FormControl<boolean>;
  defineSimultaneusFruitCheckbox: FormControl<boolean>;
  conditionalSpeedInput: FormArray<FormControl<number | null>>;
  conditionalInputEnemyQuantities: FormGroup<EnemyQuantitiesControls>;
  inputsOnDie: FormGroup<OnDieControls>;
  inputsBoard: FormGroup<BoardControls>;
  fruitRequiredGroup?: FormGroup<RangeControls>;
  simultaneousFruitGroup?: FormGroup<RangeControls>;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, BoardComponent, EnemyQuantitiesComponent, OnDieParametersComponent, RangeDetailsComponent],
  selector: 'app-edit-map-parameters',
  templateUrl: './edit-map-parameters.component.html',
  styleUrls: ['./edit-map-parameters.component.css']
})
export class EditMapParametersComponent {
  private _formBuilder = inject(NonNullableFormBuilder);
  private _eventBus = inject(EventBusService);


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
  simultaneousFruitButtonOptionList = [eSelectButton.Fixed, eSelectButton.Range, eSelectButton.Free]
  simultaneousFruitDefaultOption = eSelectButton.Free;
  fruitRequiredButtonOptionList = [eSelectButton.Fixed, eSelectButton.Range, eSelectButton.Free]
  fruitRequiredDefaultOption = eSelectButton.Free;



  get defineSpeed(): boolean {
    return this.mapParameterForm.controls.defineSpeedCheckbox.value;
  }
  set defineSpeed(value: boolean) {
    this.mapParameterForm.controls.defineSpeedCheckbox.setValue(value);
  }

  get defineDimensions(): boolean {
    return this.mapParameterForm.controls.defineDimensionsCheckbox.value;
  }
  set defineDimensions(value: boolean){
    this.mapParameterForm.controls.defineDimensionsCheckbox.setValue(value);
  }

  get defineFruitRequired(): boolean {
    return this.mapParameterForm.controls.defineFruitRequiredCheckbox.value;
  }
  set defineFruitRequired(value: boolean){
    this.mapParameterForm.controls.defineFruitRequiredCheckbox.setValue(value);
  }
  get defineSimultaneusFruit(): boolean {
    return this.mapParameterForm.controls.defineSimultaneusFruitCheckbox.value;
  }
  set defineSimultaneusFruit(value: boolean){
    this.mapParameterForm.controls.defineSimultaneusFruitCheckbox.setValue(value);
  }

  get speed(): number | null {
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

  get simultaneousFruit(): Quantity{
    if(this.mapParameters().simultaneousFruit === null){
      this.mapParameters().simultaneousFruit = new Quantity();
    }
    return this.mapParameters().simultaneousFruit;
  }

  speedValidations = new NumericValidationParameters('Speed','speedInput',1,1,30);

  mapParameterForm = this._formBuilder.group<MapParameterControls>(
    {
      defineSpeedCheckbox : this._formBuilder.control(false),
      defineDimensionsCheckbox: this._formBuilder.control(false),
      defineFruitRequiredCheckbox: this._formBuilder.control(false),
      defineSimultaneusFruitCheckbox: this._formBuilder.control(false),
      conditionalSpeedInput: this._formBuilder.array<FormControl<number | null>>([]),
      conditionalInputEnemyQuantities: this._formBuilder.group<EnemyQuantitiesControls>({}),
      inputsOnDie: this._formBuilder.group<OnDieControls>({}),
      inputsBoard: this._formBuilder.group<BoardControls>({})
    }
  );

  get conditionalSpeedInput() {
    return this.mapParameterForm.controls.conditionalSpeedInput;
  }

  get conditionalInputEnemyQuantities() {
    return this.mapParameterForm.controls.conditionalInputEnemyQuantities;
  }

  get inputsOnDie(){ 
    return this.mapParameterForm.controls.inputsOnDie;
  }

  get inputsBoard(){ 
    return this.mapParameterForm.controls.inputsBoard;
  }

  private _fruitRequiredFormGroup : FormGroup<RangeControls> = null;
  get fruitRequiredFormGroup(): FormGroup<RangeControls>{
    if(this._fruitRequiredFormGroup === null){
     this._fruitRequiredFormGroup = this._formBuilder.group<RangeControls>({});
     this.mapParameterForm.addControl('fruitRequiredGroup',this._fruitRequiredFormGroup);
    }
    return this._fruitRequiredFormGroup;
  }

  
  private _simultaneousFruitFormGroup : FormGroup<RangeControls> = null;
  get simultaneousFruitFormGroup(): FormGroup<RangeControls>{
    if(this._simultaneousFruitFormGroup === null){
     this._simultaneousFruitFormGroup = this._formBuilder.group<RangeControls>({});
     this.mapParameterForm.addControl('simultaneousFruitGroup',this._simultaneousFruitFormGroup);
    }
    return this._simultaneousFruitFormGroup;
  }

activateSpeed(value = null){
  if(this.defineSpeed && this.conditionalSpeedInput.length === 0){
    const speedInput = this._formBuilder.control<number | null>(20);
    this.conditionalSpeedInput.push(speedInput);
  }
  if(value !== null){
    this.conditionalSpeedInput.controls[0].setValue(value);
  }
}

  activateDefineFruitRequired(){}

  constructor() {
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
    if(this.mapParameters().simultaneousFruit !== null){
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
      this.mapParameters().simultaneousFruit = null
    }
    this.mapParameterForm.reset(this.mapParameterForm.value);
    this._eventBus.emit( new EmitEvent(eEmitEvent.updateJson, null));
  }

  syncEnemyQuantities(activate: boolean){

    this.eventSync.next(activate);
  } 

}
