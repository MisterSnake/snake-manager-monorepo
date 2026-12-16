import { Component, ChangeDetectionStrategy, computed, effect, input, output, signal, untracked, inject } from '@angular/core';
import { FormControl, FormGroup, NonNullableFormBuilder } from '@angular/forms';
import { eSelectButton } from 'src/app/enums/eSelectButton';
import { MapParameters } from 'src/app/models/mapParameters';
import { NumericValidationParameters } from 'src/app/models/numericValidationParameters';
import { Observable, Subject } from 'rxjs';
import { WallParameters } from 'src/app/models/wallsParameters';
import { Dimensions } from 'src/app/models/dimensions';
import { EnemyDefinitions } from 'src/app/models/enemyDefinitions';

import { ReactiveFormsModule } from '@angular/forms';
import { DropDownButtonComponent } from '../drop-down-button/drop-down-button.component';
import { NumberValidationMessagesComponent } from '../number-validation-messages/number-validation-messages.component';
import { WallsComponent } from '../walls/walls.component';

/** The controls this component adds to the `inputGroup` it receives. */
export interface BoardControls {
  defineBoardParametersCheckBox?: FormControl<boolean>;
  inputDimensionX?: FormControl<number | null>;
  inputDimensionY?: FormControl<number | null>;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, DropDownButtonComponent, NumberValidationMessagesComponent, WallsComponent],
  selector: 'app-board',
  templateUrl: './board.component.html',
  styleUrls: ['./board.component.css']
})
export class BoardComponent {
  private _builder = inject(NonNullableFormBuilder);


  readonly key = input<string>(undefined);
  readonly inputGroup = input<FormGroup<BoardControls>>(undefined);
  readonly parameters = input.required<MapParameters>();

  readonly events = input<Observable<boolean>>(undefined);
  readonly eventActivate = output<boolean>();
  readonly dimensionsForWalls = signal<{ dimensionX: number, dimensionY: number}>(null);

  eventSave = new Subject<boolean>();
  eventResize = new Subject<Dimensions>();
  // Stable references for the template: asObservable() would create new ones on every check.
  readonly eventSave$ = this.eventSave.asObservable();
  readonly eventResize$ = this.eventResize.asObservable();

  defaulOption = eSelectButton.DefineBoardWalls;
  optionListBoard = [eSelectButton.DefineBoardWalls, eSelectButton.DefineOnlyDimensions]
  readonly selectedOptionBoard = signal<eSelectButton>(undefined);

  dimensionYValidations = new NumericValidationParameters('Dimension Y','inputDimensionY',1,15,100,true,true);
  dimensionXValidations = new NumericValidationParameters('Dimension X','inputDimensionX',1,20,100,true,true);

  readonly defineBoard = computed(() => this.selectedOptionBoard() === eSelectButton.DefineBoardWalls);

  _defineBoardParametersCheckBox: FormControl<boolean> = null;
  get defineBoardParametersCheckBox(): FormControl<boolean>{ 
    if(this._defineBoardParametersCheckBox === null){
      this._defineBoardParametersCheckBox = this._builder.control(false);
      this.inputGroup().addControl('defineBoardParametersCheckBox', this._defineBoardParametersCheckBox);
    }
    return this._defineBoardParametersCheckBox;
  }

  private _dimensions : Dimensions = null
  get dimensions() {
    if(this._dimensions === null){
      this._dimensions = new Dimensions();
    }
    return this._dimensions;
  }

  readonly wallsParameters = signal<WallParameters>(null);
  get enemyDefinitions(): EnemyDefinitions{
    const parameters = this.parameters();
    if(parameters.enemyDefinitions === null){
      parameters.enemyDefinitions = new EnemyDefinitions();
    }
    return parameters.enemyDefinitions;
  }

  _dimensionXInput: FormControl<number | null> = null;
  get dimensionXInput(): FormControl<number | null>{ 
    if(this._dimensionXInput === null){
      this._dimensionXInput = this._builder.control<number | null>(35,this.dimensionXValidations.getReactiveFormValidators());
      this.inputGroup().addControl('inputDimensionX', this._dimensionXInput);
    }
    return this._dimensionXInput;
  }

  _dimensionYInput: FormControl<number | null> = null;
  get dimensionYInput(): FormControl<number | null>{ 
    if(this._dimensionYInput === null){
      this._dimensionYInput = this._builder.control<number | null>(20,this.dimensionYValidations.getReactiveFormValidators());
      this.inputGroup().addControl('inputDimensionY', this._dimensionYInput);
    }
    return this._dimensionYInput;
  }

  get dimensionX(): number{
    return this.dimensionXInput.value;
  }
  
  set dimensionX(value : number){
    this.dimensionXInput.setValue(value);
  }

  get dimensionY(): number{
    return this.dimensionYInput.value;
  }

  set dimensionY(value : number){
    this.dimensionYInput.setValue(value);
  }

  // Mirrors the checkbox control so the template can react to it, including changes made from code.
  readonly defineBoardParameters = signal(false);

  private setDefineBoardParameters(value: boolean){
    this.defineBoardParametersCheckBox.setValue(value);
    this.defineBoardParameters.set(value);
  }

  constructor() {
    // Reload the form whenever a different set of parameters is received (this also runs before the first render).
    effect(() => {
      this.parameters();
      untracked(() => {
        this.chargeParameters();
        this.dimensionsForWalls.set({ dimensionX: this.dimensionX, dimensionY: this.dimensionY});
      });
    });
    // Follows the save/cancel events of the current input and unsubscribes when it changes or on destroy.
    effect(onCleanup => {
      const subscription = this.events().subscribe((save) => untracked(() => this.saveForm(save)));
      onCleanup(() => subscription.unsubscribe());
    });
  }

  changeSelectedOptionBoard(option: eSelectButton){
    this.selectedOptionBoard.set(option);
    if(option === eSelectButton.DefineBoardWalls){
      this.wallsParameters.set(new WallParameters());
      //this.wallsParameters.setDimensions(this.dimensionX, this.dimensionY)
    }
    this.inputGroup().markAsTouched()
  }

  changeDefineBoard(event: Event){
    const checked = (event.currentTarget as HTMLInputElement).checked;
    if(!checked){
      this.inputGroup().removeControl('inputDimensionX')
      this.inputGroup().removeControl('inputDimensionY')
    }
    this.defineBoardParameters.set(checked);
    this.inputGroup().markAsTouched()
    this.eventActivate.emit(checked);
  }

  chargeParameters(){
    const parameters = this.parameters();
    if(parameters.walls !== null){
      this.selectedOptionBoard.set(eSelectButton.DefineBoardWalls);
      this.setDefineBoardParameters(true);
      this.dimensionY = parameters.walls.dimensionY;
      this.dimensionX = parameters.walls.dimensionX;
      this.dimensionsForWalls.set({ dimensionX: this.dimensionX, dimensionY: this.dimensionY});
      this.wallsParameters.set(parameters.walls);
    }else if(parameters.dimensions !== null){
      this.selectedOptionBoard.set(eSelectButton.DefineOnlyDimensions);
      this.setDefineBoardParameters(true);
      this.dimensionY = parameters.dimensions.y;
      this.dimensionX = parameters.dimensions.x;
    
    }else{
      this.setDefineBoardParameters(false);
      this.selectedOptionBoard.set(eSelectButton.DefineBoardWalls);
      this.wallsParameters.set(new WallParameters());
    //  this.wallsParameters.setDimensions(this.dimensionX, this.dimensionY)
    }

  }

  generateDimensions(){
    this.dimensions.x =  this.dimensionX;
    this.dimensions.y =  this.dimensionY;
   // this.wallsParameters.setDimensions(this.dimensionX, this.dimensionY)
    if(this.defineBoard() && !this.inputGroup().invalid){
      this.eventResize.next(this.dimensions);
    }
  }

  saveForm(save: boolean){
    
    if(save){
      const parameters = this.parameters();
      this.eventSave.next(true);
      parameters.dimensions = null;
      parameters.walls = null;
      if(this.defineBoardParameters()){
        if(this.selectedOptionBoard() === eSelectButton.DefineBoardWalls){
          parameters.walls = this.wallsParameters();
          parameters.walls.setDimensions(this.dimensionX, this.dimensionY);
        }else if (this.selectedOptionBoard() === eSelectButton.DefineOnlyDimensions && this.dimensionX !== null && this.dimensionY !== null){
          parameters.dimensions =  this.dimensions;
        }
      }
    }else{
      this.chargeParameters();
      this.eventSave.next(false);
    }
  }
}
