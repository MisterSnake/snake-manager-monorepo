import { ISnakeParams } from '../interfaces/snakeParams';
import { Coordinates } from 'src/app/models/coordinates';
import { SnakeDefinitionParameters } from './snakeDefinitionParameters';
import { FruitList } from './FruitList';  
import { FruitData } from './FruitData';


export class WallParameters implements ISnakeParams{

    private _snakeObject : SnakeDefinitionParameters = null 
    private _fruitListObject : FruitList = null
    
    set snake(value: Coordinates[]){
        if(this._snakeObject === null){
            this._snakeObject = new SnakeDefinitionParameters(this.walls,this._dimensionX, this._dimensionY)
        }
        this._snakeObject.snake = value
    }
    get snake(): Coordinates[] {
        return this._snakeObject.snake
    }

    set fruitList(value: FruitData[]){
        if(this._fruitListObject === null){
            this._fruitListObject = new FruitList()

        }
        this._fruitListObject.fruitList = value
    } 
    get fruitList():  FruitData[]{
        return this._fruitListObject.fruitList
    }

    private _walls: number[][] = null;
    get walls(): number[][]{
        const copy = new Array(this._walls.length);
        for(let i = 0; i < this._walls.length; i++){
            copy[i] = [...this._walls[i]]
        }
        return copy
    }

    set walls(value: number[][]){
        this._dimensionY = value.length;
        this._dimensionX = 0;
        this._walls = new Array(value.length);
        for(let i = 0; i < value.length; i++){
            this._walls[i] = new Array(value[i].length);
            for(let j=0; j < value[i].length; j++){
                this._walls[i][j] = value[i][j] <= 1 ? value[i][j]: 0
            }
            this._dimensionX = value[i].length
        }
    }

    get hasSnakeDefined(){
        return  this._snakeObject !== null && this._snakeObject.hasSnakeDefined
    }

    get hasWallsDefined(){ 
        return this._walls !== null;
    } 

    get hasFruitListDefined(){
        return this._fruitListObject !== null
    } 

    
   private _dimensionX: number = null
    get dimensionX() : number{
        return this._dimensionX;
    }

    private _dimensionY: number = null
    get dimensionY() : number{
        return this._dimensionY;
    }

    constructor(){

    }
    getSnakeParams(): number | object {
        const returnObject: {walls: any, snake: any, fruit_list} = {walls : null,snake: null, fruit_list: null}
        returnObject.walls = this.walls;
        if(this._snakeObject !== null){
            const returnSnake = this._snakeObject.getSnakeParams()
            if(returnSnake !== null){
                returnObject.snake = returnSnake
            }
        }
        if(this._fruitListObject !== null){
            const returnFruit = this._fruitListObject.getSnakeParams()
            if(returnFruit !== null){
                returnObject.fruit_list = returnFruit
            }
        }
        return returnObject;
    }


    chargeConfiguration(configurationObject: any): void {
        if(typeof configurationObject.walls !== 'undefined' && Array.isArray(configurationObject.walls)){
            this.walls = configurationObject.walls;
            this._dimensionX = configurationObject.walls[0].length;
            this._dimensionY = configurationObject.walls.length;
        }
        //insert here validation of enemies
        if(typeof configurationObject.snake !== 'undefined'){
           this._snakeObject = new SnakeDefinitionParameters(this.walls,this.dimensionX,this.dimensionY)
           this._snakeObject.chargeConfiguration(configurationObject)
        }
        if(Array.isArray(configurationObject.fruit_list)){
            this._fruitListObject = new FruitList()
            this._fruitListObject.chargeConfiguration(configurationObject.fruit_list)
        }


    }

    setDimensions(dimensionX: number,dimensionY: number){
        this._dimensionX = dimensionX;
        this._dimensionY = dimensionY;
    
    }
    
}