import { ISnakeParams } from '../interfaces/snakeParams';
import { Coordinates } from 'src/app/models/coordinates';
import { SnakeDefinitionParameters } from './snakeDefinitionParameters';
import { FruitList } from './FruitList';  
import { FruitData } from './FruitData';
import { JsonObject, asRecord, isTemplateUse } from '../utils';


export class WallParameters implements ISnakeParams{

    private _snakeObject : SnakeDefinitionParameters | null = null 
    private _fruitListObject : FruitList | null = null
    
    set snake(value: Coordinates[]){
        if(this._snakeObject === null){
            this._snakeObject = new SnakeDefinitionParameters(this.walls,this._dimensionX, this._dimensionY)
        }
        this._snakeObject.snake = value
    }
    /** Empty when no snake is defined (see `hasSnakeDefined`). */
    get snake(): Coordinates[] {
        return this._snakeObject?.snake ?? []
    }

    set fruitList(value: FruitData[]){
        if(this._fruitListObject === null){
            this._fruitListObject = new FruitList()

        }
        this._fruitListObject.fruitList = value
    } 
    /** Empty when no fruit list is defined (see `hasFruitListDefined`). */
    get fruitList():  FruitData[]{
        return this._fruitListObject?.fruitList ?? []
    }

    /**
     * A `fruit_list` that uses a template (other than a plain shuffled list), as loaded: it is saved unchanged while
     * the board has no fruits.
     */
    private _templatedFruitList: JsonObject | null = null
    get hasTemplatedFruitList(): boolean {
        return this._templatedFruitList !== null
    }

    /** True when the fruit list is saved as `{t_random_order: [...]}`: the game shuffles it every time the map starts. */
    get shuffleFruitList(): boolean {
        return this._fruitListObject?.shuffle ?? false
    }

    set shuffleFruitList(value: boolean) {
        if(this._fruitListObject === null){
            if(!value){
                return
            }
            this._fruitListObject = new FruitList()
        }
        this._fruitListObject.shuffle = value
    }

    private _walls: number[][] | null = null;
    /** A copy of the grid; empty when no walls are defined (see `hasWallsDefined`). */
    get walls(): number[][]{
        return (this._walls ?? []).map(row => [...row])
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

    /** The `snake` kept as loaded because it uses a template (see SnakeDefinitionParameters), or null. */
    get templatedSnake(): JsonObject | null {
        return this._snakeObject?.templatedValue ?? null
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

    
   private _dimensionX: number | null = null
    get dimensionX() : number | null{
        return this._dimensionX;
    }

    private _dimensionY: number | null = null
    get dimensionY() : number | null{
        return this._dimensionY;
    }

    /** The three map keys this class owns; each is null when not defined, so the caller can leave it out. */
    getSnakeParams(): { walls: number[][] | null, snake: object | number | null, fruit_list: unknown } {
        const returnObject: { walls: number[][] | null, snake: object | number | null, fruit_list: unknown } = {walls : null,snake: null, fruit_list: null}
        returnObject.walls = this._walls === null ? null : this.walls;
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
        if(this._templatedFruitList !== null && this.fruitList.length === 0){
            returnObject.fruit_list = structuredClone(this._templatedFruitList)
        }
        return returnObject;
    }


    /** Reads the map's `walls` grid, `snake` and `fruit_list` keys. */
    loadConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject);
        if(Array.isArray(c.walls)){
            const grid = WallParameters.toGrid(c.walls);
            this.walls = grid;
            this._dimensionX = grid.length > 0 ? grid[0].length : 0;
            this._dimensionY = grid.length;
        }
        // TODO: validate the enemies here.
        if(typeof c.snake !== 'undefined'){
           this._snakeObject = new SnakeDefinitionParameters(this.walls,this.dimensionX,this.dimensionY)
           this._snakeObject.loadConfiguration(c)
        }
        if(Array.isArray(c.fruit_list) || FruitList.isShuffled(c.fruit_list)){
            this._fruitListObject = new FruitList()
            this._fruitListObject.loadConfiguration(c.fruit_list)
        }else if(isTemplateUse(c.fruit_list)){
            this._templatedFruitList = structuredClone(c.fruit_list)
        }
    }

    /** The JSON grid as numbers: a cell that is not a number reads as 0 (free), a row that is not an array as empty. */
    private static toGrid(rows: unknown[]): number[][] {
        return rows.map(row => Array.isArray(row) ? row.map(cell => typeof cell === 'number' ? cell : 0) : [])
    }

    setDimensions(dimensionX: number | null,dimensionY: number | null){
        this._dimensionX = dimensionX;
        this._dimensionY = dimensionY;
    
    }
    
}