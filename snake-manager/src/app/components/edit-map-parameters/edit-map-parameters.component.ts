import { Component, ChangeDetectionStrategy, effect, input, untracked, inject } from '@angular/core';
import { FormArray, FormControl, FormGroup, NonNullableFormBuilder } from '@angular/forms'
import { MapParameters } from 'src/app/models/mapParameters';
import { NumericValidationParameters } from 'src/app/models/numericValidationParameters';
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
  defineSimultaneousFruitCheckbox: FormControl<boolean>;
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
  readonly selectedMapName = input<string | undefined>(undefined);
  readonly isGeneral = input.required<boolean>();
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly key = input.required<string>();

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
  get defineSimultaneousFruit(): boolean {
    return this.mapParameterForm.controls.defineSimultaneousFruitCheckbox.value;
  }
  set defineSimultaneousFruit(value: boolean){
    this.mapParameterForm.controls.defineSimultaneousFruitCheckbox.setValue(value);
  }

  get speed(): number | null {
    return this.conditionalSpeedInput.controls[0].value;
  }

  // Created on first use, so the editors always have a model object to edit.
  get enemyDefinitions(): EnemyDefinitions{
    return this.mapParameters().enemyDefinitions ??= new EnemyDefinitions();
  }

  get fruitRequired(): Quantity{
    return this.mapParameters().fruitRequired ??= new Quantity();
  }

  get simultaneousFruit(): Quantity{
    return this.mapParameters().simultaneousFruit ??= new Quantity();
  }

  speedValidations = new NumericValidationParameters('Speed','speedInput',1,1,30);

  mapParameterForm = this._formBuilder.group<MapParameterControls>(
    {
      defineSpeedCheckbox : this._formBuilder.control(false),
      defineDimensionsCheckbox: this._formBuilder.control(false),
      defineFruitRequiredCheckbox: this._formBuilder.control(false),
      defineSimultaneousFruitCheckbox: this._formBuilder.control(false),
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

  private _fruitRequiredFormGroup : FormGroup<RangeControls> | null = null;
  get fruitRequiredFormGroup(): FormGroup<RangeControls>{
    if(this._fruitRequiredFormGroup === null){
     this._fruitRequiredFormGroup = this._formBuilder.group<RangeControls>({});
     this.mapParameterForm.addControl('fruitRequiredGroup',this._fruitRequiredFormGroup);
    }
    return this._fruitRequiredFormGroup;
  }

  
  private _simultaneousFruitFormGroup : FormGroup<RangeControls> | null = null;
  get simultaneousFruitFormGroup(): FormGroup<RangeControls>{
    if(this._simultaneousFruitFormGroup === null){
     this._simultaneousFruitFormGroup = this._formBuilder.group<RangeControls>({});
     this.mapParameterForm.addControl('simultaneousFruitGroup',this._simultaneousFruitFormGroup);
    }
    return this._simultaneousFruitFormGroup;
  }

activateSpeed(value: number | null = null){
  if(this.defineSpeed && this.conditionalSpeedInput.length === 0){
    const speedInput = this._formBuilder.control<number | null>(20);
    this.conditionalSpeedInput.push(speedInput);
  }
  if(value !== null){
    this.conditionalSpeedInput.controls[0].setValue(value);
  }
}

  constructor() {
    // Reload the form whenever a different set of parameters is received.
    effect(() => {
      this.mapParameters();
      untracked(() => this.loadParameters());
    });
  }

  loadParameters(){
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
      this.defineSimultaneousFruit = true;
    }else{
      this.defineSimultaneousFruit = false;
    }
  }

  cancelChanges(){
    this.eventSave.next(false);
    this.loadParameters();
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
    if(!this.defineSimultaneousFruit){
      this.mapParameters().simultaneousFruit = null
    }
    this.mapParameterForm.reset(this.mapParameterForm.value);
    this._eventBus.emit( new EmitEvent(eEmitEvent.updateJson, null));
  }

  syncEnemyQuantities(activate: boolean){

    this.eventSync.next(activate);
  } 

}
