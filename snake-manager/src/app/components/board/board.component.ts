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
import { fieldMoment } from 'src/app/models/engineVariables';
import { JsonObject, isEditableExpression } from 'src/app/utils';
import { SectionContext } from '../section-parameters/section-context';
import { NumericValueComponent } from '../numeric-value/numeric-value.component';
import { MenuArtComponent } from '../menu-art/menu-art.component';

/** The controls this component adds to the `inputGroup` it receives. */
export interface BoardControls {
  defineBoardParametersCheckBox?: FormControl<boolean>;
  inputDimensionX?: FormControl<number | null>;
  inputDimensionY?: FormControl<number | null>;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MenuArtComponent, ReactiveFormsModule, DropDownButtonComponent, NumberValidationMessagesComponent, WallsComponent, NumericValueComponent],
  selector: 'app-board',
  templateUrl: './board.component.html',
  styleUrls: ['./board.component.css']
})
export class BoardComponent {
  private _builder = inject(NonNullableFormBuilder);
  private readonly context = inject(SectionContext, { optional: true });


  readonly key = input.required<string>();
  readonly inputGroup = input.required<FormGroup<BoardControls>>();
  readonly parameters = input.required<MapParameters>();

  readonly events = input.required<Observable<boolean>>();
  readonly eventActivate = output<boolean>();
  /** The length of the snake drawn on the board (0 for none, and while no wall grid is drawn). */
  readonly snakeLength = output<number>();
  // Set from the dimension controls before the first render (see the constructor).
  readonly dimensionsForWalls = signal<{ dimensionX: number, dimensionY: number}>({ dimensionX: 0, dimensionY: 0 });

  eventSave = new Subject<boolean>();
  eventResize = new Subject<Dimensions>();
  // Stable references for the template: asObservable() would create new ones on every check.
  readonly eventSave$ = this.eventSave.asObservable();
  readonly eventResize$ = this.eventResize.asObservable();

  defaultOption = eSelectButton.DefineBoardWalls;
  optionListBoard = [eSelectButton.DefineBoardWalls, eSelectButton.DefineOnlyDimensions]
  readonly selectedOptionBoard = signal<eSelectButton>(eSelectButton.DefineBoardWalls);

  dimensionYValidations = new NumericValidationParameters('Dimension Y','inputDimensionY',1,15,100,true,true);
  dimensionXValidations = new NumericValidationParameters('Dimension X','inputDimensionX',1,20,100,true,true);

  readonly defineBoard = computed(() => this.selectedOptionBoard() === eSelectButton.DefineBoardWalls);

  _defineBoardParametersCheckBox: FormControl<boolean> | null = null;
  get defineBoardParametersCheckBox(): FormControl<boolean>{ 
    if(this._defineBoardParametersCheckBox === null){
      this._defineBoardParametersCheckBox = this._builder.control(false);
      this.inputGroup().addControl('defineBoardParametersCheckBox', this._defineBoardParametersCheckBox);
    }
    return this._defineBoardParametersCheckBox;
  }

  private _dimensions : Dimensions | null = null
  get dimensions() {
    if(this._dimensions === null){
      this._dimensions = new Dimensions();
    }
    return this._dimensions;
  }

  // Replaced by loadParameters() and when 'define board walls' is picked.
  readonly wallsParameters = signal(new WallParameters());
  get enemyDefinitions(): EnemyDefinitions{
    const parameters = this.parameters();
    if(parameters.enemyDefinitions === null){
      parameters.enemyDefinitions = new EnemyDefinitions();
    }
    return parameters.enemyDefinitions;
  }

  _dimensionXInput: FormControl<number | null> | null = null;
  get dimensionXInput(): FormControl<number | null>{ 
    if(this._dimensionXInput === null){
      this._dimensionXInput = this._builder.control<number | null>(35,this.dimensionXValidations.getReactiveFormValidators());
      this.inputGroup().addControl('inputDimensionX', this._dimensionXInput);
    }
    return this._dimensionXInput;
  }

  _dimensionYInput: FormControl<number | null> | null = null;
  get dimensionYInput(): FormControl<number | null>{ 
    if(this._dimensionYInput === null){
      this._dimensionYInput = this._builder.control<number | null>(20,this.dimensionYValidations.getReactiveFormValidators());
      this.inputGroup().addControl('inputDimensionY', this._dimensionYInput);
    }
    return this._dimensionYInput;
  }

  get dimensionX(): number | null{
    return this.dimensionXInput.value;
  }

  set dimensionX(value : number | null){
    this.dimensionXInput.setValue(value);
  }

  get dimensionY(): number | null{
    return this.dimensionYInput.value;
  }

  set dimensionY(value : number | null){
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
        this.loadParameters();
        this.setDimensionsForWalls();
      });
    });
    // Follows the save/cancel events of the current input and unsubscribes when it changes or on destroy.
    effect(onCleanup => {
      const subscription = this.events().subscribe((save) => untracked(() => this.saveForm(save)));
      onCleanup(() => subscription.unsubscribe());
    });
  }

  // An empty dimension input counts as 0, as null did before.
  private setDimensionsForWalls(){
    this.dimensionsForWalls.set({ dimensionX: this.dimensionX ?? 0, dimensionY: this.dimensionY ?? 0});
  }

  readonly moment = fieldMoment('dimensions');
  /** The size's variables and calculations, used only without walls (a grid takes numbers). */
  readonly expressions = signal<Partial<Record<'x' | 'y', unknown>>>({});
  /** Bumped on every load, so the value controls drop what was half built. */
  readonly revision = signal(0);

  setExpression(axis: 'x' | 'y', value: unknown): void {
    this.expressions.update(all => ({ ...all, [axis]: value ?? undefined }));
    this.enableDimensionInputs();
    this.inputGroup().markAsDirty();
  }

  /** An input takes part in validation while it holds the size: not while a variable or a calculation does. */
  private enableDimensionInputs(): void {
    const axes = [['x', this.dimensionXInput, 35], ['y', this.dimensionYInput, 20]] as const;
    for (const [axis, control, fallback] of axes) {
      if (!this.defineBoard() && this.expressions()[axis] !== undefined) {
        control.disable();
      } else {
        control.enable();
        if ((control.value ?? 0) <= 0 && !this.defineBoard()) {
          control.setValue(fallback);
        }
      }
    }
  }

  changeSelectedOptionBoard(option: eSelectButton){
    this.selectedOptionBoard.set(option);
    this.enableDimensionInputs();
    if(option !== eSelectButton.DefineBoardWalls){
      this.snakeLength.emit(0);
    }
    if(option === eSelectButton.DefineBoardWalls){
      this.wallsParameters.set(new WallParameters());
      //this.wallsParameters.setDimensions(this.dimensionX, this.dimensionY)
    }
    this.inputGroup().markAsDirty()
  }

  changeDefineBoard(event: Event){
    const checked = (event.currentTarget as HTMLInputElement).checked;
    if(!checked){
      this.inputGroup().removeControl('inputDimensionX')
      this.inputGroup().removeControl('inputDimensionY')
      this.snakeLength.emit(0);
    }
    this.defineBoardParameters.set(checked);
    this.inputGroup().markAsDirty()
    this.eventActivate.emit(checked);
  }

  loadParameters(){
    const parameters = this.parameters();
    const expressions: Partial<Record<'x' | 'y', unknown>> = {};
    for (const axis of ['x', 'y'] as const) {
      const size = parameters.walls === null ? parameters.dimensions?.templated['size_' + axis] : undefined;
      if (isEditableExpression(size)) {
        expressions[axis] = size;
      }
    }
    this.expressions.set(expressions);
    this.revision.update(n => n + 1);
    if(parameters.walls !== null){
      this.selectedOptionBoard.set(eSelectButton.DefineBoardWalls);
      this.setDefineBoardParameters(true);
      this.dimensionY = parameters.walls.dimensionY;
      this.dimensionX = parameters.walls.dimensionX;
      this.setDimensionsForWalls();
      this.wallsParameters.set(parameters.walls);
    }else if(parameters.dimensions !== null){
      this.snakeLength.emit(0);
      this.selectedOptionBoard.set(eSelectButton.DefineOnlyDimensions);
      this.setDefineBoardParameters(true);
      this.dimensionY = parameters.dimensions.y;
      this.dimensionX = parameters.dimensions.x;
      this.enableDimensionInputs();
    }else{
      this.snakeLength.emit(0);
      this.setDefineBoardParameters(false);
      this.selectedOptionBoard.set(eSelectButton.DefineBoardWalls);
      this.wallsParameters.set(new WallParameters());
    //  this.wallsParameters.setDimensions(this.dimensionX, this.dimensionY)
    }
    if(parameters.walls !== null || parameters.dimensions === null){
      this.enableDimensionInputs();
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
      // these may not be in the model yet
      this.context?.draft?.keep(this.wallsParameters());
      this.context?.draft?.keep(this.dimensions);
      this.eventSave.next(true);
      const dimensionsExtra = parameters.dimensions?.extra ?? {};
      const dimensionsTemplated = parameters.dimensions?.templated ?? {};
      parameters.dimensions = null;
      parameters.walls = null;
      if(this.defineBoardParameters()){
        if(this.selectedOptionBoard() === eSelectButton.DefineBoardWalls){
          parameters.walls = this.wallsParameters();
          parameters.walls.setDimensions(this.dimensionX, this.dimensionY);
        }else if (this.selectedOptionBoard() === eSelectButton.DefineOnlyDimensions && this.dimensionX !== null && this.dimensionY !== null){
          const templated: JsonObject = { ...dimensionsTemplated };
          const dimensions = Object.assign(this.dimensions, { extra: dimensionsExtra, templated });
          for (const axis of ['x', 'y'] as const) {
            const expression = this.expressions()[axis];
            if (expression !== undefined) {
              templated['size_' + axis] = structuredClone(expression);
              dimensions[axis] = 0;
            } else {
              if (isEditableExpression(templated['size_' + axis])) {
                delete templated['size_' + axis];
              }
              dimensions[axis] = axis === 'x' ? this.dimensionX : this.dimensionY;
            }
          }
          parameters.dimensions = dimensions;
        }
      }
    }else{
      this.loadParameters();
      this.eventSave.next(false);
    }
  }
}
