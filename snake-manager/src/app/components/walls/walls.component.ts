import { ChangeDetectorRef, Component, OnInit, OnDestroy, ChangeDetectionStrategy, effect, input, untracked } from '@angular/core';
import { eSelectButton } from 'src/app/enums/eSelectButon';
import { WallParameters } from 'src/app/models/wallsParameters';
import { Coordinates } from 'src/app/models/coordinates';
import { Observable, Subscription } from 'rxjs';
import { UntypedFormGroup } from '@angular/forms';
import { Dimensions } from 'src/app/models/dimesions';
import { eDirection } from 'src/app/enums/eDirection';
import { EnemyData } from 'src/app/models/EnemyData';
import { eSize } from 'src/app/enums/eSize';
import { OptionButtonService } from 'src/app/services/option-button.service';
import { EnemyDefinitions } from 'src/app/models/enemyDefinitions';
import { EnemyCandidates } from 'src/app/models/EnemyCandidates';
import { eEnemyType } from 'src/app/enums/eEnemyType';
import { ToastrService } from 'ngx-toastr';
import { FruitData } from 'src/app/models/FruitData';
import { EventBusService } from 'src/app/services/event-bus.service';
import { eEmitEvent } from 'src/app/enums/eEmitEvent';
import { EmitEvent } from 'src/app/models/EmitEvent';
import { FruitService } from 'src/app/services/fruit.service';
import { NgIf, NgFor, NgClass, NgSwitch, NgSwitchCase } from '@angular/common';
import { DropDownButtonComponent } from '../drop-down-button/drop-down-button.component';
import { FruitListComponent } from '../fruit-list/fruit-list.component';


@Component({
  // Default on purpose. The grid, the snake, the enemies and the fruits are plain arrays edited in place in
  // thousands of places (about 140 fields, 740 references), and none of it is covered by behavior tests, so
  // this component keeps the Default strategy. Its inputs are signals, and the two event subscriptions
  // below call markForCheck() because they change state outside of template events.
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [NgIf, NgFor, NgClass, NgSwitch, NgSwitchCase, DropDownButtonComponent, FruitListComponent],
  selector: 'app-walls',
  templateUrl: './walls.component.html',
  styleUrls: ['./walls.component.css']
})
export class WallsComponent implements OnInit, OnDestroy { 

  readonly key = input<string>(undefined);
  readonly dimensions = input<{
    dimensionX: number;
    dimensionY: number;
}>(undefined);
  readonly enemyDefinitionsParameters = input<EnemyDefinitions>(undefined);

  readonly wallsParameters = input.required<WallParameters>();

   
  readonly inputGroup = input<UntypedFormGroup>(undefined);

  enumSelectButton = eSelectButton
  enumSize = eSize

  editionOptions : eSelectButton[] = [eSelectButton.Walls, eSelectButton.Snake,eSelectButton.Enemies, eSelectButton.Fruits]
  defaultEditionOption = eSelectButton.Walls
  selectedEditionOption = this.defaultEditionOption

  stageSnakePositioning : {head: number, body0: number, body: number } = {
    head:   1,
    body0:  2,
    body:   3
  }


 displayMatrixValues={
    available: 0,
    walls: 1,
    snakeHead: 2,
    snakeBody: 3,
    enemyNormal: 4,
    enemyErratic: 5
  }

  editionMatrixValues ={
    noChanges: -1,
    changeToFree: 0,
    changeToWalls: 1,
    availableSnakePosition: 2,
    changeToSnakeBody: 3,
    changeToEnemy: 4,
    avalaibleEnemyDirection: 5,
    changeToEnemyDirection: 6,
    selectedEnemyDirection: 7,
    changeToFruitPoint: 8,
    changeToFruitRange: 9
  }

  

  currentSnakePositioningStage : number = this.stageSnakePositioning.head
  lastSnakeCoordinates : Coordinates = null;
  
  get reducedSelectionAvailable(): boolean{
    return (this.selectedEditionOption === eSelectButton.Snake && (this.currentSnakePositioningStage === this.stageSnakePositioning.body0 ||this.currentSnakePositioningStage === this.stageSnakePositioning.body ))
            ||(this.selectedEditionOption === eSelectButton.Enemies   && (this.currentStageEnemyPositioning === this.stageEnemyPositioning.configuring || this.currentStageEnemyPositioning === this.stageEnemyPositioning.selected))


  }

  get onlyFreeCellSelection():boolean{
    return (this.selectedEditionOption === eSelectButton.Snake && (this.currentSnakePositioningStage === this.stageSnakePositioning.head))
            || (this.selectedEditionOption === eSelectButton.Enemies && this.currentStageEnemyPositioning === this.stageEnemyPositioning.placing)
            || (this.selectedEditionOption === eSelectButton.Fruits && this.currentFruitSelectionMode == this.fruitSelectionMode.singlePoint)

  }

  readonly eventSave = input<Observable<boolean>>(undefined); 
  readonly eventResize = input<Observable<Dimensions>>(undefined);
  
  private _saveSubscription = new Subscription();
  private _resizeSubscription = new Subscription();

  editedAfterRezising = false; 

  changeOne = 1
  addWallRange = 2
  deleteWallRange = 3
  invertWallRange = 4

  selectedOption : number = this.changeOne;
  startRange = false;
  firstCoordinate :{i: number, j :number} = null

  displayArray : number[][] = [];
  tempArray : number[][] = []
  editionArray: number[][]=[];
  snakeList: Coordinates[] = null
  tempSnakeList: Coordinates[] = null
  

  constructor(private _selecButtonService: OptionButtonService,
              private _toastr: ToastrService,
              private _eventBus : EventBusService,
              private _fruitService: FruitService,
              private _changeDetector: ChangeDetectorRef
               ) { 
    // Reload the grid whenever different walls parameters are received (this also runs before the first render).
    effect(() => {
      this.wallsParameters();
      untracked(() => this.chargeParameters());
    });
  }
  ngOnDestroy(): void {
    this._saveSubscription.unsubscribe();
    this._resizeSubscription.unsubscribe();
  }

  ngOnInit(): void {
    this._resizeSubscription = this.eventResize().subscribe((dimensions) => {
      this.changeDimensions(dimensions.x,dimensions.y);
      this._changeDetector.markForCheck();
    });
    this._saveSubscription = this.eventSave().subscribe((save) => {
      this.saveForm(save);
      this._changeDetector.markForCheck();
    })
  }

  clickCell(i, j){
    switch(this.selectedEditionOption){
      case eSelectButton.Walls:
        this.clickCellWalls(i, j)
        break
      case eSelectButton.Snake:
        this.clickCellSnake(i,j)
        break
      case eSelectButton.Enemies:
        this.clickCellEnemies(i,j)
        break
      case eSelectButton.Fruits:
        this.clickCellFruit(i,j)
        break
    }
  }

  clickCellWalls(i, j){
    if(this.selectedOption === this.changeOne){
      this.displayArray[i][j] = this.displayArray[i][j] === 1? 0 :(this.displayArray[i][j] === 0 ? 1 : this.displayArray[i][j]);
      this.editionArray[i][j] = this.editionMatrixValues.noChanges
      this.markAsEdited()
    }else if(this.firstCoordinate === null){
      this.setFirstRange(i,j);
    }else{
      switch(this.selectedOption){
        case this.addWallRange:
          this.changeRange(i,j,(cell) => cell === 0 ? 1 : cell);
          break;
        case this.deleteWallRange:
          this.changeRange(i,j,(cell) => cell === 1 ? 0:cell);
          break;
        case this.invertWallRange:
          this.changeRange(i,j,(cell) => cell === 1? 0 :(cell === 0 ? 1 : cell));
          break;
      }
      this.markAsEdited()
    }
  }

  clickCellSnake(i, j){
    switch(this.currentSnakePositioningStage){
      case this.stageSnakePositioning.head:
          if(this.displayArray[i][j] === 0){
            this.lastSnakeCoordinates = new Coordinates(i,j);
            this.displayArray[i][j] = 2;
            this.currentSnakePositioningStage = this.stageSnakePositioning.body0;
            this.markAvailableSnakeCoordinates();
            this.snakeList = [new Coordinates(i,j)];
          }
        break;
      case this.stageSnakePositioning.body0:
      case this.stageSnakePositioning.body:
        if(this.displayArray[i][j] === this.displayMatrixValues.available &&  this.editionArray[i][j] === this.editionMatrixValues.changeToSnakeBody){
          this.markSelectedSnakeRange(i,j);
          this.lastSnakeCoordinates = new Coordinates(i,j);
          this.currentSnakePositioningStage = this.stageSnakePositioning.body;
          console.log(this.displayArray)
          this.markAvailableSnakeCoordinates();
          this.markAsEdited()
        }
        break;
    }
  }

  markAsEdited(){
    if(!this.editedAfterRezising){
      this.editedAfterRezising =true;
    }
    this.inputGroup().markAsTouched();
  }

  onMouseOver(i, j){
    switch(this.selectedEditionOption){
      case eSelectButton.Walls:
        this.onMouseOverWalls(i, j)
        break
      case eSelectButton.Snake:
        this.onMouseOverSnake(i,j)
        break
      case eSelectButton.Enemies:
        this.onMouseOverEnemies(i,j)
        break
      case eSelectButton.Fruits:
        this.onMouseOverFruit(i,j)
        break
    }
  }

  onMouseOverWalls(i, j){
    if(this.firstCoordinate === null){
      this.editionArray[i][j] = this.displayArray[i][j] === 0?1:0;
      switch(this.selectedOption){
        case this.addWallRange:
          this.editionArray[i][j] = 1;
          break;
        case this.deleteWallRange:
          this.editionArray[i][j] = 0;
          break;
        case this.invertWallRange:
        case this.changeOne:
          this.editionArray[i][j] = this.displayArray[i][j] === 0?1:0;
          break;
      }
      return;
    }

    switch(this.selectedOption){
      case this.addWallRange:
        this.changeEditionArrayRange(i,j,(cell) => cell === 0 ? 1 : cell);
        break;
      case this.deleteWallRange:
        this.changeEditionArrayRange(i,j,(cell) => cell === 1 ? 0:cell) ;
        break;
      case this.invertWallRange:
        this.changeEditionArrayRange(i,j,(cell) => cell === 1? 0 :(cell === 0 ? 1 : cell));
        break;
    }
  }

  onMouseOverSnake(i,j){
    switch(this.currentSnakePositioningStage){
      case this.stageSnakePositioning.head:
          this.editionArray[i][j] = 2;
        break;
      case this.stageSnakePositioning.body0:
        case this.stageSnakePositioning.body:
        this.previewSnakeSegment(i,j);
        break;
    }
  }


  onMouseOut(i,j){
    switch(this.selectedEditionOption){
      case eSelectButton.Walls:
        this.onMouseOutWalls(i,j)
        break;
      case eSelectButton.Snake:
        this.onMouseOutSnake(i,j);
        break;
      case eSelectButton.Enemies:
        this.onMouseOutEnemies(i,j);
        break;
      case eSelectButton.Fruits:
        this.onMouseOutFruit(i,j);
        break;
    }
  }

  onMouseOutWalls(i,j){
    if(this.firstCoordinate === null){
      this.editionArray[i][j] = this.editionMatrixValues.noChanges;
    }
  }

  onMouseOutSnake(i,j){
    switch(this.currentSnakePositioningStage){
      case this.stageSnakePositioning.head:
        if(this.firstCoordinate === null){
          this.editionArray[i][j] = this.editionMatrixValues.noChanges;
        }
        break;
      case this.stageSnakePositioning.body0:
      case this.stageSnakePositioning.body: 
        break;
    }
  }

  changeRange(i: number,j: number,change:(cell:number) => number){
    let dimI: {first: number, last: number} = {first:0, last:0}
    let dimJ: {first: number, last: number} = {first:0, last:0}
    if(this.firstCoordinate.i < i){
      dimI.first = this.firstCoordinate.i;
      dimI.last = i;
    }else{
      dimI.first = i;
      dimI.last = this.firstCoordinate.i;
    }
    if(this.firstCoordinate.j < j){
      dimJ.first = this.firstCoordinate.j;
      dimJ.last = j;
    }else{
      dimJ.first = j;
      dimJ.last = this.firstCoordinate.j;
    }
    for(let fi = dimI.first; fi <= dimI.last; fi++){
      for(let fj = dimJ.first; fj <= dimJ.last; fj++){
        this.displayArray[fi][fj] = change(this.displayArray[fi][fj]); 
      }
    }
    this.firstCoordinate = null;
    this.resetEditionArray();
  }

  changeEditionArrayRange(i: number,j: number,change:(cell:number) => number){
    let dimI: {first: number, last: number} = {first:0, last:0}
    let dimJ: {first: number, last: number} = {first:0, last:0}
    if(this.firstCoordinate.i < i){
      dimI.first = this.firstCoordinate.i;
      dimI.last = i;
    }else{
      dimI.first = i;
      dimI.last = this.firstCoordinate.i;
    }
    if(this.firstCoordinate.j < j){
      dimJ.first = this.firstCoordinate.j;
      dimJ.last = j;
    }else{
      dimJ.first = j;
      dimJ.last = this.firstCoordinate.j;
    }
    for(let fi = 0; fi < this.editionArray.length; fi++){
      for(let fj = 0; fj < this.editionArray[fi].length; fj++){
        if(fi >= dimI.first && fi <= dimI.last && fj >= dimJ.first && fj <= dimJ.last){
          this.editionArray[fi][fj] = change(this.displayArray[fi][fj]);
        }else{
          this.editionArray[fi][fj] = this.editionMatrixValues.noChanges;
        }
      }
    }
  }

  resetEditionArray(){
    for( let i = 0; i < this.editionArray.length;i++){
      this.editionArray[i] = new Array(this.displayArray[i].length).fill(this.editionMatrixValues.noChanges);
    }
  }

  setFirstRange(i:number,j:number){
    this.firstCoordinate = {i:i, j:j};
  }

  changeSelectionMode(option: number){
    this.selectedOption = option;
    this.firstCoordinate = null;
    this.resetEditionArray();
  }


  changeGridSize(dimensionX: number, dimensionY: number){ 
    this.changeGridSizeBoard(dimensionX, dimensionY)
    this.changeGridSizeSnake(dimensionX, dimensionY)
    this.changeGridSizeEnemies(dimensionX, dimensionY)
    this.changeGridSizeFruits(dimensionX, dimensionY)
 
  }

  changeGridSizeBoard(dimensionX: number, dimensionY: number){
    this.displayArray = new Array(dimensionY);
    this.editionArray = new Array(dimensionY);
    
    for(let i = 0; i< this.displayArray.length; i++){
      this.displayArray[i] = new Array(dimensionX);
      this.editionArray[i] = new Array(dimensionX);
      for(let j = 0; j < this.displayArray[i].length; j++){
        if(i < this.tempArray.length && j < this.tempArray[i].length){
          this.displayArray[i][j] = this.tempArray[i][j];
        }else{
          this.displayArray[i][j] = 0;
        }
        this.editionArray[i][j] = this.editionMatrixValues.noChanges;
      }
    }
  }

  changeGridSizeSnake(dimensionX: number, dimensionY: number){
    this.removeSnake()
    let rescueSnake = !this.tempSnakeList.some(x => x.i >= dimensionY || x.j >= dimensionX )
    this.snakeList = rescueSnake ?  [...this.tempSnakeList] : []
    if(this.snakeList.length > 0  ){
      this.currentSnakePositioningStage = this.stageSnakePositioning.body
      this.lastSnakeCoordinates = this.snakeList[this.snakeList.length - 1]
      this.chargeSnake()
      if(this.selectedEditionOption === eSelectButton.Snake){
        this.markAvailableSnakeCoordinates()
      }
    }else{
      this.currentSnakePositioningStage = this.stageSnakePositioning.head
      this.lastSnakeCoordinates = null
    }
  }

  changeGridSizeEnemies(dimensionX: number, dimensionY: number){
    this.tempEnemy = null
    this.selectedEnemy = null
    this.currentStageEnemyPositioning = this.stageEnemyPositioning.placing
    this.enemyList = []
    for (let enemy of this.tempEnemyList){
      if(enemy.coordinates.i < dimensionY && enemy.coordinates.j < dimensionX){
        this.enemyList.push(enemy)
      }
    }
    this.chargeEnemies()
  }

  chargeParameters(){
    this.removeSnake()
    
    if(this.wallsParameters().hasWallsDefined){
      this.selectedEditionOption = eSelectButton.Walls
      this.displayArray = this.wallsParameters().walls;
      this.tempArray = this.wallsParameters().walls;
      this.editionArray =  new Array(this.dimensions().dimensionY)
      let editionFill = new Array(this.dimensions().dimensionX).fill(this.editionMatrixValues.noChanges);
      this.initializeFruitGrid()
      for(let i = 0; i < this.editionArray.length; i++){
        this.editionArray[i] = [...editionFill]
      }
      if(this.wallsParameters().hasSnakeDefined){
        this.snakeList = this.wallsParameters().snake.map(c => new Coordinates(c.i, c.j))
        this.tempSnakeList = [...this.snakeList]
        this.currentSnakePositioningStage = this.stageSnakePositioning.body
        this.lastSnakeCoordinates = new Coordinates(this.snakeList[this.snakeList.length-1].i, this.snakeList[this.snakeList.length-1].j)
        this.chargeSnake()
      }else{
        this.lastSnakeCoordinates = null
      }
      const enemyDefinitionsParameters = this.enemyDefinitionsParameters();
      if(enemyDefinitionsParameters.defineEnemyCandidates){
        // clone: the editor must never mutate the model's EnemyData before Save
        this.enemyList = [
          ...(enemyDefinitionsParameters.normalEnemyList?.enemyList ?? []).map(e => e.clone()),
          ...(enemyDefinitionsParameters.erraticEnemyList?.enemyList ?? []).map(e => e.clone())
        ]
        this.tempEnemyList = this.enemyList.map(e => e.clone())
        this.tempEnemy = null
        this.selectedEnemy = null
        this.chargeEnemies()
      }else{
        this.resetEnemyDirectionsMatrix()
      }
      if(this.wallsParameters().hasFruitListDefined){
        //this.initializeFruitGrid();
        this.fruitList = this.wallsParameters().fruitList.map(f => f.clone())
        this.tempFruitList = [...this.fruitList]
        this.chargeFruits()
      }else{
        this.initializeFruitGrid()
      }
    }else{
      this.snakeList = []
      this.tempSnakeList = []
      this.tempArray = []
      this.editionArray = []
      this.enemyList = []
      this.tempEnemyList = []
      this.tempFruitList = []
      this.changeDimensions(this.dimensions().dimensionX, this.dimensions().dimensionY);
    }
  }

  chargeSnake(){
    this.displayArray[this.snakeList[0].i][this.snakeList[0].j] = this.displayMatrixValues.snakeHead
    for(let index = 1; index < this.snakeList.length; index++){
      this.displayArray[this.snakeList[index].i][this.snakeList[index].j] = this.displayMatrixValues.snakeBody
    }
  }

  chargeEnemies(){
    for(let enemy of this.enemyList){
      this.displayArray[enemy.coordinates.i][enemy.coordinates.j] = enemy.enemyType === eEnemyType.normal ? this.displayMatrixValues.enemyNormal : this.displayMatrixValues.enemyErratic
    }
     this.markPermanentEnemiesDirections()
  }

  saveForm(save: boolean){
    if(save){
      this.wallsParameters().walls = this.displayArray;
      this.wallsParameters().snake = this.snakeList.map(c => new Coordinates(c.i, c.j))
      this.wallsParameters().fruitList = this.fruitList.map(f => f.clone())
      const enemyDefinitionsParameters = this.enemyDefinitionsParameters();
      enemyDefinitionsParameters.normalEnemyList = new EnemyCandidates(eEnemyType.normal)
      enemyDefinitionsParameters.erraticEnemyList = new EnemyCandidates(eEnemyType.erratic)
      enemyDefinitionsParameters.normalEnemyList.enemyList = this.enemyList.filter(x => x.enemyType === eEnemyType.normal).map(e => e.clone())
      enemyDefinitionsParameters.erraticEnemyList.enemyList = this.enemyList.filter(x => x.enemyType === eEnemyType.erratic).map(e => e.clone())
    }else{
      this.chargeParameters();
    }
  }

  changeDimensions(dimensionX: number, dimensionY: number){
    const dimensions = this.dimensions();
    dimensions.dimensionX = dimensionX;
    dimensions.dimensionY = dimensionY;
    if(this.editedAfterRezising){
      this.tempArray = this.displayArray
      this.tempEnemyList = [...this.enemyList] 
      this.tempSnakeList = [...this.snakeList]
      this.tempFruitList = [...this.fruitList]
    }
    this.firstCoordinate = null
    this.changeGridSize(dimensionX, dimensionY);
    this.editedAfterRezising =false;
  }

  changeSelectedEditionOption(selectedOption: eSelectButton){
    if(this.selectedEditionOption === eSelectButton.Snake){
      if(this.currentSnakePositioningStage === this.stageSnakePositioning.body0){
        this.removeSnake()
      }else {
        this.resetEditionArray()
      }
    }
    this.selectedEditionOption = selectedOption;
    if(this.selectedEditionOption ===  eSelectButton.Snake &&  this.currentSnakePositioningStage  === this.stageSnakePositioning.body){

      this.markAvailableSnakeCoordinates();
    }
  }

  clickButtonRemoveSnake(){
    this.removeSnake()
    this.inputGroup().markAsTouched()
  }

  removeSnake(){
    for (let row of this.displayArray){
      for(let i =0; i < row.length; i++){
        if (row[i] === this.displayMatrixValues.snakeHead || row[i] === this.displayMatrixValues.snakeBody){
          row[i] = this.displayMatrixValues.available;
        }
      }
    }
    this.currentSnakePositioningStage = this.stageSnakePositioning.head
    this.resetEditionArray();
    this.snakeList = []

  }

  markAvailableSnakeCoordinates(){
    console.log(this.lastSnakeCoordinates)
    this.resetEditionArray()
    //right
    for(let j=1; j <this.dimensions().dimensionX; j++){
      let jIndex =  this.addJ(this.lastSnakeCoordinates.j , j) 
      if(this.displayArray[this.lastSnakeCoordinates.i][jIndex] !== 0 || this.editionArray[this.lastSnakeCoordinates.i][jIndex] !== -1){
        break;
      }
      this.editionArray[this.lastSnakeCoordinates.i][jIndex] = 2;  
    } 
   //left
    for(let j=1; j <this.dimensions().dimensionX; j++){
      let jIndex =  this.subJ(this.lastSnakeCoordinates.j, j)
      if(this.displayArray[this.lastSnakeCoordinates.i][jIndex] !== 0 ){
        break;
      }
      this.editionArray[this.lastSnakeCoordinates.i][jIndex] = 2;  
    } 

    //down
    for(let i=1; i <this.dimensions().dimensionY; i++){
      let iIndex =  this.addI(this.lastSnakeCoordinates.i, i)
      if(this.displayArray[iIndex][this.lastSnakeCoordinates.j] !== 0 ){
        break;
      }
      this.editionArray[iIndex][this.lastSnakeCoordinates.j] = 2;  
    } 
    //up
    for(let i=1; i <this.dimensions().dimensionY; i++){
      let iIndex = this.subI(this.lastSnakeCoordinates.i, i) 
      if(this.displayArray[iIndex][this.lastSnakeCoordinates.j] !== 0 ){
        break;
      }
      this.editionArray[iIndex][this.lastSnakeCoordinates.j] = 2;  
    } 
  }

  cleanEditionGridAfterLeave(){
    let isPositioningEnemy = this.currentStageEnemyPositioning === this.stageEnemyPositioning.configuring || this.currentStageEnemyPositioning === this.stageEnemyPositioning.selected
    for(let row of this.editionArray){
      for(let i = 0; i < row.length; i++){
        if(row[i] === this.editionMatrixValues.changeToSnakeBody){
          row[i] = this.editionMatrixValues.availableSnakePosition
        }else if(row[i] === this.editionMatrixValues.avalaibleEnemyDirection 
          || (isPositioningEnemy && row[i] === this.editionMatrixValues.changeToEnemy)
          || (isPositioningEnemy && row[i] === this.editionMatrixValues.selectedEnemyDirection)
          ){
            //dont erase
        }else if(row[i] !== this.editionMatrixValues.availableSnakePosition){
          row[i] = this.editionMatrixValues.noChanges
        }
      }
    }
  }


  markSelectedSnakeRange(i,j){
    
      for(let i =0; i < this.dimensions().dimensionY; i++){
        if(this.editionArray[i][this.lastSnakeCoordinates.j] === this.editionMatrixValues.availableSnakePosition){
          this.editionArray[i][this.lastSnakeCoordinates.j] = this.editionMatrixValues.noChanges;
        }
      }
      for(let j =0; j < this.dimensions().dimensionX; j++){
        if(this.editionArray[this.lastSnakeCoordinates.i][j] === this.editionMatrixValues.availableSnakePosition){
          this.editionArray[this.lastSnakeCoordinates.i][j] = this.editionMatrixValues.noChanges;
        }
      }
    
      if(i === this.lastSnakeCoordinates.i){
        this.searchSnakePositionHorizontally(i, j, (i,j) => this.markSnakeBodyDisplayArray(i,j))
      }else if(j === this.lastSnakeCoordinates.j){
        this.searchSnakePositionVertically(i, j, (i,j) => this.markSnakeBodyDisplayArray(i,j))
      }
    
  }


  previewSnakeSegment(i, j){
    for(let i =0; i < this.dimensions().dimensionY; i++){
      if(this.editionArray[i][this.lastSnakeCoordinates.j] === this.editionMatrixValues.changeToSnakeBody){
        this.editionArray[i][this.lastSnakeCoordinates.j] = this.editionMatrixValues.availableSnakePosition;
      }
    }
    for(let j =0; j < this.dimensions().dimensionX; j++){
      if(this.editionArray[this.lastSnakeCoordinates.i][j] === this.editionMatrixValues.changeToSnakeBody){
        this.editionArray[this.lastSnakeCoordinates.i][j] = this.editionMatrixValues.availableSnakePosition;
      }
    }
    if(this.editionArray[i][j] === this.editionMatrixValues.availableSnakePosition){
      if(i === this.lastSnakeCoordinates.i){
        this.searchSnakePositionHorizontally(i, j, (i,j) => this.markSnakeBodyEditionArray(i,j))
      }else if(j === this.lastSnakeCoordinates.j){
        this.searchSnakePositionVertically(i, j, (i,j) => this.markSnakeBodyEditionArray(i,j))
      }
    }
  } 

  searchSnakePositionHorizontally(i: number, finalJ: number, markFunction: (i:number,j:number) => void){
    for(let j = 1; j< this.dimensions().dimensionX; j++){
      let plusJ =  this.addJ(this.lastSnakeCoordinates.j , j) 
      let minusJ = this.subJ(this.lastSnakeCoordinates.j , j)
      if(this.displayArray[i][plusJ] !== this.displayMatrixValues.available || minusJ === finalJ){
        this.markSnakePositionToLeft(i,finalJ, markFunction)
        return;
      }
      if(this.displayArray[i][minusJ] !== this.displayMatrixValues.available|| plusJ === finalJ){
        this.markSnakePositionToRight(i,finalJ,markFunction)
        return;
      }
    }
  }

  searchSnakePositionVertically(finalI : number, j: number, markFunction: (i:number,j:number) => void){
    for(let i = 1; i< this.dimensions().dimensionY; i++){
      let plusI =  this.addI(this.lastSnakeCoordinates.i , i) 
      let minusI = this.subI(this.lastSnakeCoordinates.i , i)
      if(this.displayArray[plusI][j] !== this.displayMatrixValues.available || finalI === minusI){
        this.markSnakePositionToUp(finalI,j, markFunction)
        return;
      }
      if(this.displayArray[minusI][j] !== this.displayMatrixValues.available || finalI === plusI){
        this.markSnakePositionToDown(finalI,j, markFunction)
        return;
      }
    } 
  }

  markSnakePositionToRight(i: number, finalJ: number, markFunction: (i:number,j:number) => void){
    
    for(let j = 1; j < this.dimensions().dimensionX; j++){
      let jIndex = this.addJ(this.lastSnakeCoordinates.j,j);
      if(this.displayArray[i][jIndex] !== this.displayMatrixValues.available){
        return;
      }
      markFunction(i,jIndex)
      if(finalJ === jIndex){
        return;
      }
    }
  }




  markSnakePositionToLeft(i: number, finalJ: number, markFunction: (i:number,j:number) => void){
    for(let j = 1; j < this.dimensions().dimensionX; j++){
      let jIndex = this.subJ(this.lastSnakeCoordinates.j,j);
      if(this.displayArray[i][jIndex] !== this.displayMatrixValues.available){
        return;
      }
      markFunction(i,jIndex)
      if(finalJ === jIndex){
        return;
      }
    }
  }

  markSnakePositionToUp(finalI: number, j : number, markFunction: (i:number,j:number) => void){
    for(let i = 1; i < this.dimensions().dimensionY; i++){
      let iIndex = this.subI(this.lastSnakeCoordinates.i,i);
      if(this.displayArray[iIndex][j] !== this.displayMatrixValues.available){
        return;
      }
      markFunction(iIndex,j)
      if(finalI === iIndex){
        return;
      }
    }
  }

  
  markSnakePositionToDown(finalI: number, j : number, markFunction: (i:number,j:number) => void){
    for(let i = 1; i < this.dimensions().dimensionY; i++){
      let iIndex = this.addI(this.lastSnakeCoordinates.i,i);
      if(this.displayArray[iIndex][j] !== this.displayMatrixValues.available){
        return;
      }
      markFunction(iIndex,j)
      if(finalI === iIndex){
        return
      }
    }
  }


  markSnakeBodyEditionArray(i: number,j: number){
    this.editionArray[i][j] = this.editionMatrixValues.changeToSnakeBody
  }

  markSnakeBodyDisplayArray(i: number,j: number){
    this.displayArray[i][j] = this.displayMatrixValues.snakeBody
    this.snakeList.push(new Coordinates(i,j))
  }

  addJ(currentJ, plusJ): number{
    return (currentJ + plusJ) % this.dimensions().dimensionX;
  }

  subJ(currentJ, minusJ): number{
    return (this.dimensions().dimensionX + currentJ - minusJ) % this.dimensions().dimensionX;
  }

  addI(currentI, plusI): number{
    return (currentI + plusI) % this.dimensions().dimensionY;
  }

  subI(currentI, minusI): number{
    return (this.dimensions().dimensionY + currentI - minusI) % this.dimensions().dimensionY;
  }



  //----------------------Enemy menus

  permanentDirectionMatrix: number[][]

  stageEnemyPositioning = {
    placing:   1,
    configuring: 2,
    selected: 3
  }

  currentStageEnemyPositioning = this.stageEnemyPositioning.placing

  tempEnemy: Coordinates = null
  selectedEnemy: EnemyData = null
  enemyList: EnemyData[] = []
  tempEnemyList: EnemyData[] = []

  availableEnemyTypes = [eSelectButton.EnemyTypeNormal, eSelectButton.EnemyTypeRandom]
  defaultEnemyType = eSelectButton.EnemyTypeNormal
  selectedEnemyType : eSelectButton = this.defaultEnemyType

  availableEnemyDirections = [eSelectButton.Up, eSelectButton.Down, eSelectButton.Left, eSelectButton.Right]
  defaultEnemyDirection = eSelectButton.SelectEnemyDirection
  selectedEnemyDirection : eSelectButton = this.defaultEnemyDirection

  onMouseOverEnemies(i: number,j: number){
    switch(this.currentStageEnemyPositioning)
    {
      case this.stageEnemyPositioning.placing:
        if(this.displayArray[i][j] === this.displayMatrixValues.available){
          this.editionArray[i][j] = this.editionMatrixValues.changeToEnemy
        }
        break;
      case this.stageEnemyPositioning.configuring:
      case this.stageEnemyPositioning.selected:
        if(this.editionArray[i][j] === this.editionMatrixValues.avalaibleEnemyDirection){
          this.editionArray[i][j] = this.editionMatrixValues.changeToEnemyDirection
        }
        break
    }
  }

  onMouseOutEnemies(i,j){
    switch(this.currentStageEnemyPositioning){
      case this.stageEnemyPositioning.placing:
        this.editionArray[i][j] = this.editionMatrixValues.noChanges
        break
      case this.stageEnemyPositioning.configuring:
      case this.stageEnemyPositioning.selected:
        if(this.editionArray[i][j] === this.editionMatrixValues.changeToEnemyDirection){
          this.editionArray[i][j] = this.editionMatrixValues.avalaibleEnemyDirection
        }
        break
    }
  }

  clickCellEnemies(i,j){
    switch(this.currentStageEnemyPositioning){
      case this.stageEnemyPositioning.placing:
        if(this.displayArray[i][j] === this.displayMatrixValues.available){
          this.startPlacingEnemy(i,j)
        }else if(this.displayArray[i][j] === this.displayMatrixValues.enemyNormal || this.displayArray[i][j] === this.displayMatrixValues.enemyErratic){
         
          this.editEnemy(i,j)
        }
        break
      case this.stageEnemyPositioning.configuring:
        if(this.editionArray[i][j] === this.editionMatrixValues.changeToEnemyDirection){
          this.setEnemyDirectionFromBoard(i,j)
          this.markAsEdited()
        }
        break
      case this.stageEnemyPositioning.selected:
        if(this.editionArray[i][j] === this.editionMatrixValues.changeToEnemyDirection){
          this.setEnemyDirectionFromBoard(i,j)
          this.markAsEdited()
        }else if(this.editionArray[i][j] === this.editionMatrixValues.noChanges){
          this.finishEnemyEdition()
        }
        break
    }
  }

  startPlacingEnemy(i,j){
    let crossCells = this.getCrossCells(i,j)
    this.editionArray[i][j] = this.editionMatrixValues.changeToEnemy
    this.editionArray[crossCells.iPlus][j] = this.editionMatrixValues.avalaibleEnemyDirection
    this.editionArray[crossCells.iMinus][j] = this.editionMatrixValues.avalaibleEnemyDirection
    this.editionArray[i][crossCells.jPlus] = this.editionMatrixValues.avalaibleEnemyDirection
    this.editionArray[i][crossCells.jMinus] = this.editionMatrixValues.avalaibleEnemyDirection
    this.tempEnemy = new Coordinates(i,j)
    this.currentStageEnemyPositioning = this.stageEnemyPositioning.configuring
    this.selectedEnemyDirection = eSelectButton.SelectEnemyDirection
  }

  setEnemyDirectionFromBoard(selectedI: number, selectedJ: number){
    let crossCells = this.getCrossCells(this.tempEnemy.i,this.tempEnemy.j)
    let direction = this.getEnemyDirectionFromBoard(selectedI, selectedJ, crossCells)
    this.setEnemyDirection(direction,selectedI,selectedJ,crossCells)
    this.setDirectionDropDown(direction)
  }

  changeDropDownEnemyDirection(selectedOption: eSelectButton){
    let crossCells = this.getCrossCells(this.tempEnemy.i,this.tempEnemy.j)
    let directionValues =  this.getEnemyDirectionFromDropDown(selectedOption,crossCells)
    this.setEnemyDirection(directionValues.direction,directionValues.i,directionValues.j,crossCells)
  }

  setDirectionDropDown(directon :eDirection){
    switch(directon){
      case   eDirection.up:
        this.selectedEnemyDirection = eSelectButton.Up
        break;
      case eDirection.down:
        this.selectedEnemyDirection = eSelectButton.Down
        break;
      case eDirection.left:
        this.selectedEnemyDirection = eSelectButton.Left
        break;
      case eDirection.right:
        this.selectedEnemyDirection = eSelectButton.Right
        break;
    }
  }

  getCrossCells(i:number, j: number):{iPlus: number,iMinus: number, jPlus: number,jMinus: number  }{
    return{
      iPlus   : this.addI(i, 1),
      iMinus  : this.subI(i, 1),
      jPlus   : this.addJ(j, 1),
      jMinus  : this.subJ(j, 1)
    }
  }

  setEnemyDirection(direction: eDirection, selectedI: number, selectedJ: number, crossCells:{iPlus: number,iMinus: number, jPlus: number,jMinus: number  }){

    this.setEnemyDisplayArray(this.tempEnemy.i, this.tempEnemy.j)
    this.editionArray[crossCells.iPlus][this.tempEnemy.j] = this.editionMatrixValues.avalaibleEnemyDirection
    this.editionArray[crossCells.iMinus][this.tempEnemy.j] = this.editionMatrixValues.avalaibleEnemyDirection
    this.editionArray[this.tempEnemy.i][crossCells.jPlus] = this.editionMatrixValues.avalaibleEnemyDirection
    this.editionArray[this.tempEnemy.i][crossCells.jMinus] = this.editionMatrixValues.avalaibleEnemyDirection
    this.editionArray[selectedI][selectedJ] = this.editionMatrixValues.selectedEnemyDirection
    if(this.currentStageEnemyPositioning === this.stageEnemyPositioning.configuring){
      let enemy = new EnemyData(this.tempEnemy.i, this.tempEnemy.j,direction, this._selecButtonService.getEnemyType(this.selectedEnemyType));
      this.enemyList.push(enemy)
      this.selectedEnemy = enemy
      this.currentStageEnemyPositioning = this.stageEnemyPositioning.selected
      this.syncronizeEnemyCount(this.selectedEnemy.enemyType)
    }else{
      this.selectedEnemy.direction = direction
    }
    
  }

  getEnemyDirectionFromBoard(i,j, crossCells:{iPlus: number,iMinus: number, jPlus: number,jMinus: number  }){
    if(i === crossCells.iPlus){
       return eDirection.down
    }else if(i === crossCells.iMinus){
      return eDirection.up
    }else if(j === crossCells.jPlus){
      return eDirection.right
    }else if(j === crossCells.jMinus){
      return eDirection.left
    }
  }

  getEnemyDirectionFromDropDown(directionSelected: eSelectButton, crossCells:{iPlus: number,iMinus: number, jPlus: number,jMinus: number  }): {direction: eDirection, i:number, j:number}{

    let returnValue = {
      direction: eDirection.down,
      i: this.tempEnemy.i,
      j: this.tempEnemy.j
    }
    switch(directionSelected){
      case eSelectButton.Up:
        returnValue.i = crossCells.iMinus
        returnValue.direction = eDirection.up
        break
      case eSelectButton.Down:
        returnValue.i = crossCells.iPlus
        returnValue.direction = eDirection.down
        break
      case eSelectButton.Left:
        returnValue.j = crossCells.jMinus
        returnValue.direction = eDirection.left
        break
      case eSelectButton.Right:
        returnValue.j = crossCells.jPlus
        returnValue.direction = eDirection.right
        break
    }
    return returnValue
  }

  setEnemyDisplayArray(i,j){
    switch(this.selectedEnemyType){
      case eSelectButton.EnemyTypeNormal:
        this.displayArray[i][j] = this.displayMatrixValues.enemyNormal
        return
      case eSelectButton.EnemyTypeRandom:
        this.displayArray[i][j] = this.displayMatrixValues.enemyErratic
        return
    }
  }

  changeSelectedEnemyType(enemyType: eSelectButton){
    this.selectedEnemyType = enemyType
   // if(this.currentStageEnemyPositioning === this.stageEnemyPositioning.selected){
      this.setEnemyDisplayArray(this.tempEnemy.i,this.tempEnemy.j)
   // }
   if(this.currentStageEnemyPositioning === this.stageEnemyPositioning.selected){
      this.selectedEnemy.enemyType = this._selecButtonService.getEnemyType(enemyType)
    }
    this.syncronizeEnemyCount(eEnemyType.normal)
    this.syncronizeEnemyCount(eEnemyType.erratic)
  }

  finishEnemyEdition(){
    if(this.selectedEnemy !== null){
      this.markPermanentEnemyDirection(this.selectedEnemy)
    }
    this.currentStageEnemyPositioning = this.stageEnemyPositioning.placing
    this.selectedEnemy = null
    this.tempEnemy = null
    this.resetEditionArray()
    this.inputGroup().markAsTouched()
    //this._toastr.success('Enemy successfully created/edited', 'Done')
  }

  editEnemy(i, j){
    this.currentStageEnemyPositioning = this.stageEnemyPositioning.selected
    let enemy = this.enemyList.find(x => x.coordinates.i === i && x.coordinates.j === j)
    this.selectedEnemy = enemy
    this.markPermanentEnemyDirection(enemy, true)
    this.tempEnemy = new Coordinates(i,j)
    this.selectedEnemyType = this._selecButtonService.getEnemyTypeButton(enemy.enemyType)
    this.setEnemyDisplayArray(i, j)
    this.setDirectionDropDown(enemy.direction)
    this.changeDropDownEnemyDirection( this.selectedEnemyDirection)
   
  }


  removeSelectedEnemy(){
    const index = this.enemyList.indexOf(this.selectedEnemy);
    if (index > -1) {
      this.displayArray[this.selectedEnemy.coordinates.i][this.selectedEnemy.coordinates.j] = this.displayMatrixValues.available
      this.enemyList.splice(index, 1);
      this.markPermanentEnemyDirection( this.selectedEnemy, true)
      let enemyType = this.selectedEnemy.enemyType;
      this.selectedEnemy = null
      this.tempEnemy = null
      this.currentStageEnemyPositioning = this.stageEnemyPositioning.placing
      this.resetEditionArray()
      this.inputGroup().markAsTouched()
      this.syncronizeEnemyCount(enemyType)
    }
  }

  syncronizeEnemyCount( enemyType: eEnemyType){
    let event : eEmitEvent;
    switch(enemyType){
      case eEnemyType.normal:
        event = eEmitEvent.changeBoardDefinedNormalEnemies;
        break;
      case eEnemyType.erratic:
        event = eEmitEvent.changeBoardDefinedRandomEnemies;
        break;
    }
    this._eventBus.emit(new EmitEvent(event,this.enemyList.filter(x => x.enemyType === enemyType).length))
  } 


  removeEnemyDirections(){
    for(let row of this.permanentDirectionMatrix){
      for(let j = 0; j < row.length; j++){
        row[j] = 0
      }
    }
  }

  resetEnemyDirectionsMatrix(){
    this.permanentDirectionMatrix = new Array(this.dimensions().dimensionY)
    for(let i = 0; i < this.permanentDirectionMatrix.length; i++){
      let newRow = new Array(this.dimensions().dimensionX)
      this.permanentDirectionMatrix[i] = newRow.fill(0)
    }
  }

  markPermanentEnemiesDirections(){
    this.resetEnemyDirectionsMatrix()
    for(let enemy of this.enemyList){
      this.markPermanentEnemyDirection(enemy)
    }
  }


  markPermanentEnemyDirection(enemy: EnemyData, remove: boolean = false){
    let change = remove ? -1 : 1
    switch(enemy.direction){
      case eDirection.down:
        this.permanentDirectionMatrix[this.addI(enemy.coordinates.i,1)][enemy.coordinates.j] += change
        break
      case eDirection.up:
        this.permanentDirectionMatrix[this.subI(enemy.coordinates.i,1)][enemy.coordinates.j] += change
        break  
      case eDirection.right:
        this.permanentDirectionMatrix[enemy.coordinates.i][this.addJ(enemy.coordinates.j,1)] += change
        break 
      case eDirection.left:
        this.permanentDirectionMatrix[enemy.coordinates.i][this.subJ(enemy.coordinates.j,1)] += change
        break  
    }
  }

  //------------fruit-----------------------

  public fruitList: FruitData[] = []
  permanentFruitPointsMatrix : number[][] =[]
  permanentFruitRangeMatrix: number[][] = [] 
  tempFruitList: FruitData[] = []

  fruitSelectionMode = {
    singlePoint:  1,
    probableRange:2
  }

  lastFruitRangeCoordinate : Coordinates = null


  initializeFruitGrid(){
    this.initializeFruitPointGrid()
    this.initializeFruitRangeGrid()
  } 

  initializeFruitPointGrid(){
    this.permanentFruitPointsMatrix = new Array(this.dimensions().dimensionY)
    for(let i = 0 ; i < this.permanentFruitPointsMatrix.length; i++ ){
      this.permanentFruitPointsMatrix[i] = (new Array(this.dimensions().dimensionX)).fill(0)
    }
  }

  initializeFruitRangeGrid(){
    this.permanentFruitRangeMatrix = new Array(this.dimensions().dimensionY)
    for(let i = 0 ; i < this.permanentFruitRangeMatrix.length; i++ ){
      this.permanentFruitRangeMatrix[i] = (new Array(this.dimensions().dimensionX)).fill(0)
    }
  }


  changeGridSizeFruits(dimensionX:number, dimensionY: number){ 
    this.initializeFruitGrid()
    this.fruitList = []
    for(let fruit of this.tempFruitList){
      if(fruit.usePoint){
        if(fruit.iPoint <= this.dimensions().dimensionY && fruit.jPoint <= this.dimensions().dimensionX){
          this.fruitList.push(fruit)
        }
      }if(fruit.entireIRange){
        this.fruitList.push(fruit)
      }else {
        this.cropRangeCoordinates(fruit,dimensionX,dimensionY)
      }
    }
    this.chargeFruits()
  }

  cropRangeCoordinates(fruit: FruitData, dimensionX: number, dimensionY: number){
    if(fruit.useIRange){
      if(fruit.fromI >=  dimensionY || fruit.fromJ >= dimensionX){
        return;
      }else{
        let validToI: number = fruit.toI
        let validToJ: number = fruit.toJ
        if(fruit.toI >= dimensionY){
          validToI = dimensionY - 1
        }
        if(fruit.toJ >= dimensionX){
          validToJ = dimensionX - 1
        }
        let validatedFruit = new FruitData(fruit.fromI,fruit.fromJ,true,validToI,validToJ)
        this.fruitList.push(validatedFruit)
      }
    }
  }



  currentFruitSelectionMode = this.fruitSelectionMode.singlePoint
    
  changeSelectionModeFruit(selectionMode :number){
    this.currentFruitSelectionMode = selectionMode
    this.lastFruitRangeCoordinate = null
  }

  clickCellFruit(i:number, j: number){
    if(this.currentFruitSelectionMode === this.fruitSelectionMode.singlePoint){
     if(this.displayArray[i][j] !== this.displayMatrixValues.walls ){
        this.fruitList.push(new FruitData(i,j))
       // this._toastr.success('Select fruit from the fruit list to edit it', 'Fruit Created!')
       this._toastr.success('Fruit created in indicated point', 'Fruit Created!')
       this.markAsEdited()
        this.permanentFruitPointsMatrix[i][j] += 1 
     }

    }else if(this.currentFruitSelectionMode === this.fruitSelectionMode.probableRange){
      if(this.lastFruitRangeCoordinate === null){
        this.lastFruitRangeCoordinate = new Coordinates(i,j)
      }else{
        this.fruitList.push(new FruitData( this.lastFruitRangeCoordinate.i , this.lastFruitRangeCoordinate.j,true,i,j))
        //this._toastr.success('Select fruit from the fruit list to edit it', 'Fruit Created!')
        this._toastr.success('Fruit created in indicated range', 'Fruit Created!')
        this.markAsEdited()
        this.updateSelectedFruitRange()
        this.lastFruitRangeCoordinate = null
      }
    }
  }

  markFruitSelectedRange(i: number, j: number){
    this.resetEditionArray()
    let iIndex = this.lastFruitRangeCoordinate.i
    while (iIndex !== i){
      this.markFruitSelectedRangeRow(iIndex, this.lastFruitRangeCoordinate.j, j)
      iIndex = this.addI(iIndex,1)
    }
    this.markFruitSelectedRangeRow(iIndex, this.lastFruitRangeCoordinate.j, j)
  }

  markFruitSelectedRangeRow(iIndex: number, initialJ: number, finalJ: number){
    while(initialJ !== finalJ){ 
      this.editionArray[iIndex][initialJ] = this.editionMatrixValues.changeToFruitRange
      initialJ = this.addJ(initialJ,1)
    }
    this.editionArray[iIndex][initialJ] = this.editionMatrixValues.changeToFruitRange
  }

  updateSelectedFruitRange(){
    for(let i = 0; i < this.dimensions().dimensionY; i++){
      for(let j = 0; j < this.dimensions().dimensionX; j++){
        if(this.editionArray[i][j] === this.editionMatrixValues.changeToFruitRange){
          this.permanentFruitRangeMatrix[i][j] += 1
          this.editionArray[i][j] = this.editionMatrixValues.noChanges
        }
      }
    }
  }

  onMouseOverFruit(i:number, j: number){
    if(this.currentFruitSelectionMode === this.fruitSelectionMode.singlePoint){
      if(this.displayArray[i][j] === this.displayMatrixValues.available){
        this.editionArray[i][j] = this.editionMatrixValues.changeToFruitPoint 
     
      }
    }else if(this.currentFruitSelectionMode === this.fruitSelectionMode.probableRange){
      if(this.lastFruitRangeCoordinate === null){
        this.editionArray[i][j] = this.editionMatrixValues.changeToFruitRange
      }else{
        this.markFruitSelectedRange(i,j)
      }
    }
  }

  onMouseOutFruit(i:number, j: number){
    if(this.currentFruitSelectionMode === this.fruitSelectionMode.singlePoint){
      if(this.editionArray[i][j] === this.editionMatrixValues.changeToFruitPoint){
        this.editionArray[i][j] = this.editionMatrixValues.noChanges 

      }
      
    }else if(this.currentFruitSelectionMode === this.fruitSelectionMode.probableRange){
      if(this.lastFruitRangeCoordinate === null && this.editionArray[i][j] === this.editionMatrixValues.changeToFruitRange){
        this.editionArray[i][j] = this.editionMatrixValues.noChanges 

      }
    }
  }

  chargeFruits(){
    
    this.initializeFruitGrid()
    for(let fruit of this.fruitList){
      if(fruit.usePoint){
        this.permanentFruitPointsMatrix[fruit.iPoint][fruit.jPoint] += 1
      }else{
        this.markFruitsProbableRanges(fruit)
      }
    }
  }

  markFruitsProbableRanges(fruit: FruitData){
    if(!fruit.freeRange){
      let initialI = fruit.fromI ?? 0
      let finalI = fruit.toI ?? this.dimensions().dimensionY - 1
      let initialJ = fruit.fromJ ?? 0
      let finalJ = fruit.toJ ?? this.dimensions().dimensionX - 1
      this.markFruitProbableRange(initialI,finalI,initialJ,finalJ)
    }
  }

  markFruitProbableRange(fromI: number,toI: number, fromJ: number, toJ: number){
    this.resetEditionArray()
    let iIndex = fromI
    while (iIndex !== toI){
      this.markFruitProbableRangeRow(iIndex, fromJ, toJ)
      iIndex = this.addI(iIndex,1)
    }
    this.markFruitProbableRangeRow(iIndex, fromJ, toJ)
  }

  markFruitProbableRangeRow(iIndex: number, initialJ: number, finalJ: number){
    let currentJ = initialJ
    while(currentJ !== finalJ){ 
      this.permanentFruitRangeMatrix[iIndex][currentJ] += 1
      currentJ = this.addJ(currentJ,1)
    }
    this.permanentFruitRangeMatrix[iIndex][currentJ] += 1
  }

  updateFromList(fruit: FruitData){
    this.chargeFruits();
  }

}
