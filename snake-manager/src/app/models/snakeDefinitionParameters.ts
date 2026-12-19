import { ISnakeParams } from '../interfaces/snakeParams'
import { Coordinates } from 'src/app/models/coordinates';
import { JsonObject, asRecord, containsTemplateUse, hasKeys, isRecord, isTemplateUse, num, unknownKeys, withUnknownKeys } from '../utils';

// `size` belongs to the section (SectionParameters), which adds it to what this class builds.
const OWNED_KEYS = ['head', 'tail', 'size'];
// The tail is rebuilt from the snake's cells, so its turns cannot keep other keys.
const HEAD_OWNED_KEYS = ['x', 'y', 'direction'];


export class SnakeDefinitionParameters implements ISnakeParams{


    
    // Empty when no snake is defined.
    private _snake: Coordinates[] = []
    private extra: JsonObject = {}
    private headExtra: JsonObject = {}
    /**
     * The `snake` as loaded when it, its head or its tail uses a template: it cannot be traced on the board, so it is
     * saved unchanged until a snake is drawn.
     */
    private _templated: JsonObject | null = null

    set snake(value: Coordinates[] | null){
        // a removed snake takes its keys with it
        if(this.hasSnakeDefined && !value?.length){
            this.extra = {}
            this.headExtra = {}
        }
        if(value?.length){
            this._templated = null
        }
        this._snake = value === null ? [] : [...value]
    }


    get snake(){
        return [...this._snake]
    }

    /** True when the snake comes from a template (see `_templated`). */
    get templated(): boolean {
        return this._templated !== null
    }

    /** The `snake` kept as loaded because it uses a template, or null. */
    get templatedValue(): JsonObject | null {
        return this._templated === null ? null : structuredClone(this._templated)
    }


    get hasSnakeDefined(){
        return this._snake.length >0 
    }



    constructor(
      private walls: number[][], 
      dimensionX : number | null = null,
      dimensionY : number | null = null){
        // An unknown size behaves as 0 (as null did in the arithmetic before).
        this.dimensionX = dimensionX ?? 0
        this.dimensionY = dimensionY ?? 0
    }

    private readonly dimensionX: number
    private readonly dimensionY: number


    getSnakeParams(): object | null {
        if(!this.hasSnakeDefined){
            if(this._templated !== null){
                return structuredClone(this._templated)
            }
            return hasKeys(this.extra) ? withUnknownKeys({}, this.extra) : null;
        }
        const snakeHead = this._snake[0]
        let previousI = snakeHead.i
        let previousJ = snakeHead.j
        let iChanged = false
        let jChanged =  false
        const changes: ({ x: number } | { y: number })[] = []
        let lastChange = 0;
        const iFrequency = Math.round(this.dimensionY / 2) -1;
        const jFrequency = Math.round(this.dimensionX / 2) -1;
        for(let i=1; i < this._snake.length; i++){
            if(previousI !== this._snake[i].i){
                if(jChanged ){
                    changes.push({x:previousJ}) 
                    lastChange = i
                }else if((i - lastChange) == iFrequency){
                    changes.push({y:previousI}) 
                    lastChange = i
                }
                iChanged = true
                jChanged = false
                previousI = this._snake[i].i
            }
            if(previousJ !== this._snake[i].j){
                
                if(iChanged ){
                    changes.push({y:previousI}) 
                    lastChange = i
                }else if((i - lastChange) == jFrequency){
                    changes.push({x:previousJ}) 
                    lastChange = i
                }
                iChanged = false
                jChanged = true
                previousJ = this._snake[i].j
            }
        }
        if( lastChange < this._snake.length - 1){
            if(iChanged){
                changes.push({y:this._snake[this._snake.length - 1].i}) 
            }else if(jChanged){
                changes.push({x:this._snake[this._snake.length - 1].j}) 
            }
        }
        return withUnknownKeys({
            head: withUnknownKeys({x: snakeHead.j, y:snakeHead.i, direction: this.getSnakeDirection(snakeHead,changes[0])}, this.headExtra),
            tail: changes   
        }, this.extra)
    }

    // With no change at all (a straight snake ending at its last cell) the direction falls back to the y rule with
    // `undefined`, as before: 'up'.
    getSnakeDirection(snakeHead: Coordinates, firstChange: { x: number } | { y: number } | undefined){
        if(firstChange === undefined){
            return 'up'
        }
        if('x' in firstChange){
            return snakeHead.j > firstChange.x ? 'right' : 'left'
        }
        return snakeHead.i > firstChange.y ? 'down' : 'up'
    }

    addJ(currentJ: number, plusJ: number): number{
        return (currentJ + plusJ) % this.dimensionX;
    }

    subJ(currentJ: number, minusJ: number): number{
        return (this.dimensionX + currentJ - minusJ) % this.dimensionX;
    }

    addI(currentI: number, plusI: number): number{
        return (currentI + plusI) % this.dimensionY;
    }

    subI(currentI: number, minusI: number): number{
        return (this.dimensionY + currentI - minusI) % this.dimensionY;
    }

//----------------------load snake configuration---------------------------
//-------------------------------------------------------------------------


/** Reads the map's `snake` key: the head, then the tail as the turns to the next row (`y`) or column (`x`). */
loadConfiguration(configurationObject: unknown): void {
    const c = asRecord(configurationObject);
    if(typeof c.snake === 'undefined'){
        return
    }
    this._snake = []
    this._templated = null
    const snake = asRecord(c.snake)
    const head = asRecord(snake.head)
    if(isTemplateUse(c.snake) || containsTemplateUse([head.x, head.y, head.direction, snake.tail])){
        this._templated = structuredClone(snake)
        this.extra = {}
        this.headExtra = {}
        return
    }
    this.extra = unknownKeys(snake, OWNED_KEYS)
    this.headExtra = unknownKeys(head, HEAD_OWNED_KEYS)
    const headI = num(head.y)
    const headJ = num(head.x)
    if(headI === null || headJ === null){
        // Without a head the tail cannot be traced: there is no snake.
        return
    }
    this._snake.push(new Coordinates(headI, headJ))
    let previousI = headI
    let previousJ = headJ
    if(!Array.isArray(snake.tail)){
        return
    }
    for(const segment of snake.tail){
        if(!isRecord(segment)){
            continue
        }
        const y = num(segment.y)
        const x = num(segment.x)
        if(y !== null && x !== null){
            if(previousI !== y){
                this.searchSnakePositionVertically(previousI, y, x)
                previousI = y
            }else if (previousJ !== x){
                this.searchSnakePositionHorizontally(previousJ, y, x)
                previousJ = x
            }
        }else if(y !== null){
            this.searchSnakePositionVertically(previousI, y, previousJ)
            previousI = y
        }else if(x !== null){
            this.searchSnakePositionHorizontally(previousJ, previousI, x)
            previousJ = x
        }
    }
 }



  searchSnakePositionHorizontally(lastJ: number,i: number, finalJ: number){
    for(let j = 1; j< this.dimensionX; j++){
      const plusJ =  this.addJ(lastJ , j) 
      const minusJ = this.subJ(lastJ , j)
      if(this.walls[i][plusJ] !== 0 || minusJ === finalJ){
        this.markSnakePositionToLeft(lastJ,i,finalJ)
        return;
      }
      if(this.walls[i][minusJ] !== 0|| plusJ === finalJ){
        this.markSnakePositionToRight(lastJ,i,finalJ)
        return;
      }
    }
  }

  searchSnakePositionVertically(lastI: number, finalI : number, j: number){
    for(let i = 1; i< this.dimensionY; i++){
      const plusI =  this.addI(lastI , i) 
      const minusI = this.subI(lastI , i)
      if(this.walls[plusI][j] !== 0 || finalI === minusI){
        this.markSnakePositionToUp(lastI,finalI,j)
        return;
      }
      if(this.walls[minusI][j] !== 0 || finalI === plusI){
        this.markSnakePositionToDown(lastI,finalI,j)
        return;
      }
    } 
  }

  markSnakePositionToRight(lastJ:number, i: number, finalJ: number){
    
    for(let j = 1; j < this.dimensionX; j++){
      const jIndex = this.addJ(lastJ,j);
      if(this.walls[i][jIndex] !== 0){
        return;
      }
      this.markSnake(i,jIndex)
      if(finalJ === jIndex){
        return;
      }
    }
  }




  markSnakePositionToLeft(lastJ:number,i: number, finalJ: number){
    for(let j = 1; j < this.dimensionX; j++){
      const jIndex = this.subJ(lastJ,j);
      if(this.walls[i][jIndex] !== 0){
        return;
      }
      this.markSnake(i,jIndex)
      if(finalJ === jIndex){
        return;
      }
    }
  }

  markSnakePositionToUp(lastI: number, finalI: number, j : number){
    for(let i = 1; i < this.dimensionY; i++){
      const iIndex = this.subI(lastI,i);
      if(this.walls[iIndex][j] !== 0){
        return;
      }
      this.markSnake(iIndex,j)
      if(finalI === iIndex){
        return;
      }
    }
  }

  
  markSnakePositionToDown(lastI: number,finalI: number, j : number){
    for(let i = 1; i < this.dimensionY; i++){
      const iIndex = this.addI(lastI,i);
      if(this.walls[iIndex][j] !== 0){
        return;
      }
      this.markSnake(iIndex,j)
      if(finalI === iIndex){
        return
      }
    }
  }


  markSnake(i: number, j: number){
    this._snake.push(new Coordinates(i,j));

  }





    
}