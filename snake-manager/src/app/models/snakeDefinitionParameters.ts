import { ISnakeParams } from '../interfaces/snakeParams'
import { Coordinates } from 'src/app/models/coordinates';


export class SnakeDefinitionParameters implements ISnakeParams{


    
    // Empty when no snake is defined.
    private _snake: Coordinates[] = []

    set snake(value: Coordinates[] | null){
        this._snake = value === null ? [] : [...value]
    }

    get snake(){
        return [...this._snake]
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
            return null;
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
        return  {
            head: {x: snakeHead.j, y:snakeHead.i, direction: this.getSnakeDirection(snakeHead,changes[0])},
            tail: changes   
        }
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

//----------------------charge snake configuration-------------------------
//-------------------------------------------------------------------------


chargeConfiguration(configurationObject: any): void {
    if(typeof configurationObject.snake !== 'undefined'){
        this._snake = []
         if(!(typeof configurationObject.snake?.head?.y === 'number' &&  typeof configurationObject.snake.head.x === 'number')){
             // Without a head the tail cannot be traced: there is no snake.
             return
         }
         this._snake.push(new Coordinates(configurationObject.snake.head.y,configurationObject.snake.head.x))
         let previousI: number = configurationObject.snake.head.y
         let previousJ: number = configurationObject.snake.head.x
         if(Array.isArray(configurationObject.snake.tail)){
             for(const segment of configurationObject.snake.tail){
                 if(typeof segment.y === 'number' && typeof segment.x === 'number'){
                     if(previousI !== segment.y){
                        this.searchSnakePositionVertically(previousI ,segment.y, segment.x)
                        previousI = segment.y
                      }else if (previousJ !== segment.x){
                        this.searchSnakePositionHorizontally(previousJ ,segment.y, segment.x)
                        previousJ = segment.x
                     }

                 }else if(typeof segment.y === 'number'){
                    this.searchSnakePositionVertically(previousI ,segment.y, previousJ)
                    previousI = segment.y

                 }else if(typeof segment.x === 'number'){
                    this.searchSnakePositionHorizontally(previousJ , previousI, segment.x)
                    previousJ = segment.x
                 }
             }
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