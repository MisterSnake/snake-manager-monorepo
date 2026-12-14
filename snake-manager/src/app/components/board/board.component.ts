import { Component, OnInit, Input, OnDestroy, Output, EventEmitter } from '@angular/core';
import { UntypedFormGroup, UntypedFormBuilder, UntypedFormControl } from '@angular/forms';
import { eSelectButton } from 'src/app/enums/eSelectButon';
import { MapParameters } from 'src/app/models/mapParameters';
import { NumericValidationParameters } from 'src/app/models/numericValidationParameters';
import { Observable, Subscription, Subject } from 'rxjs';
import { WallParameters } from 'src/app/models/wallsParameters';
import { Dimensions } from 'src/app/models/dimesions';
import { EnemyDefinitions } from 'src/app/models/enemyDefinitions';
import { NgIf } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { DropDownButtonComponent } from '../drop-down-button/drop-down-button.component';
import { NumberValidationMessagesComponent } from '../number-validation-messages/number-validation-messages.component';
import { WallsComponent } from '../walls/walls.component';

@Component({
  imports: [NgIf, ReactiveFormsModule, DropDownButtonComponent, NumberValidationMessagesComponent, WallsComponent],
  selector: 'app-board',
  templateUrl: './board.component.html',
  styleUrls: ['./board.component.css']
})
export class BoardComponent implements OnInit, OnDestroy {

  @Input() key: string;
  @Input() inputGroup: UntypedFormGroup;
  _parameters : MapParameters = null
  @Input() set parameters(value: MapParameters){
    this._parameters = value;
    this.chargeParameters();
  }
  get parameters() : MapParameters{
    return this._parameters;
  }

  @Input() events: Observable<boolean>
  @Output() eventActivate : EventEmitter<boolean> = new EventEmitter<boolean>();
  public  dimensionsForWalls : { dimensionX: number, dimensionY: number};

  eventSave = new Subject<boolean>();
  eventResize = new Subject<Dimensions>();

  _eventSubscription = new Subscription() 

  defaulOption = eSelectButton.DefineBoardWalls;
  optionListBoard = [eSelectButton.DefineBoardWalls, eSelectButton.DefineOnlyDimensions]
  selectedOptionBoard : eSelectButton

  dimensionYValidations = new NumericValidationParameters('Dimension Y','inputDimensionY',1,15,100,true,true);
  dimensionXValidations = new NumericValidationParameters('Dimension X','inputDimensionX',1,20,100,true,true);

  get defineBoard(){
    return this.selectedOptionBoard === eSelectButton.DefineBoardWalls;
  }

  _defineBoardParametersCheckBox = null;
  get defineBoardParametersCheckBox(): UntypedFormControl{ 
    if(this._defineBoardParametersCheckBox === null){
      this._defineBoardParametersCheckBox = this._builder.control(false);
      this.inputGroup.addControl('defineBoardParametersCheckBox', this._defineBoardParametersCheckBox);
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

  wallsParameters : WallParameters = null;
  get enemyDefinitions(): EnemyDefinitions{
    if(this._parameters.enemyDefinitions === null){
      this._parameters.enemyDefinitions = new EnemyDefinitions();
    }
    return this._parameters.enemyDefinitions;
  }

  _dimensionXInput = null;
  get dimensionXInput(): UntypedFormControl{ 
    if(this._dimensionXInput === null){
      this._dimensionXInput = this._builder.control(35,this.dimensionXValidations.getReactiveFormValidators());
      this.inputGroup.addControl('inputDimensionX', this._dimensionXInput);
    }
    return this._dimensionXInput;
  }

  _dimensionYInput = null;
  get dimensionYInput(): UntypedFormControl{ 
    if(this._dimensionYInput === null){
      this._dimensionYInput = this._builder.control(20,this.dimensionYValidations.getReactiveFormValidators());
      this.inputGroup.addControl('inputDimensionY', this._dimensionYInput);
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

  get defineBoardParameters(): boolean{
    return  this.defineBoardParametersCheckBox.value;
  }
  
  set defineBoardParameters(value: boolean){

    this.defineBoardParametersCheckBox.setValue(value);
    
  }

  constructor(private _builder: UntypedFormBuilder) { }

  ngOnDestroy(): void {
    this._eventSubscription.unsubscribe();
  }

  ngOnInit(): void {
    this.dimensionsForWalls = { dimensionX: this.dimensionX, dimensionY: this.dimensionY};
    this._eventSubscription = this.events.subscribe((save) => this.saveForm(save));
  }

  changeSelectedOptionBoard(option: eSelectButton){
    this.selectedOptionBoard = option;
    if(this.selectedOptionBoard === eSelectButton.DefineBoardWalls){
      this.wallsParameters = new WallParameters();
      //this.wallsParameters.setDimensions(this.dimensionX, this.dimensionY)
    }
    this.inputGroup.markAsTouched()
  }

  changeDefineBoard(values){
    if(!values.currentTarget.checked){
      this.inputGroup.removeControl('inputDimensionX')
      this.inputGroup.removeControl('inputDimensionY')
    }
    this.inputGroup.markAsTouched()
    this.eventActivate.emit(values.currentTarget.checked);
  }

  chargeParameters(){
    if(this.parameters.walls !== null){
      this.selectedOptionBoard = eSelectButton.DefineBoardWalls;
      this.defineBoardParameters = true;
      this.dimensionY = this.parameters.walls.dimensionY;
      this.dimensionX = this.parameters.walls.dimensionX;
      this.dimensionsForWalls = { dimensionX: this.dimensionX, dimensionY: this.dimensionY};
      this.wallsParameters = this.parameters.walls;
    }else if(this.parameters.dimensions !== null){
      this.selectedOptionBoard = eSelectButton.DefineOnlyDimensions;
      this.defineBoardParameters = true;
      this.dimensionY = this.parameters.dimensions.y;
      this.dimensionX = this.parameters.dimensions.x;
    
    }else{
      this.defineBoardParameters = false;
      this.selectedOptionBoard = eSelectButton.DefineBoardWalls;
      this.wallsParameters = new WallParameters();
    //  this.wallsParameters.setDimensions(this.dimensionX, this.dimensionY)
    }

  }

  generateDimensions(){
    this.dimensions.x =  this.dimensionX;
    this.dimensions.y =  this.dimensionY;
   // this.wallsParameters.setDimensions(this.dimensionX, this.dimensionY)
    if(this.defineBoard && !this.inputGroup.invalid){
      this.eventResize.next(this.dimensions);
    }
  }

  saveForm(save: boolean){
    
    if(save){
      this.eventSave.next(true);
      this.parameters.dimensions = null;
      this.parameters.walls = null;
      if(this.defineBoardParameters){
        if(this.selectedOptionBoard === eSelectButton.DefineBoardWalls){
          this.parameters.walls = this.wallsParameters;
          this.parameters.walls.setDimensions(this.dimensionX, this.dimensionY);
        }else if (this.selectedOptionBoard === eSelectButton.DefineOnlyDimensions && this.dimensionX !== null && this.dimensionY !== null){
          this.parameters.dimensions =  this.dimensions;
        }
      }
    }else{
      this.chargeParameters();
      this.eventSave.next(false);
    }
  }
}

