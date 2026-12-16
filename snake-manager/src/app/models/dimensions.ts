import {ISnakeParams} from './../interfaces/snakeParams'

export class Dimensions implements ISnakeParams{
    constructor(public x: number | null = null,public  y:number | null = null){}

    chargeConfiguration(configurationObject: any): void {
       if(typeof configurationObject.size_x === 'number'){
            this.x = configurationObject.size_x;
       }else{
            this.x = 0;
       }
       if(typeof configurationObject.size_y === 'number'){
            this.y = configurationObject.size_y;
        }else{
            this.y = 0;
        }
    } 
    getSnakeParams() {
        return  {  
            size_x: this.x
            ,size_y: this.y
        };
    }
}