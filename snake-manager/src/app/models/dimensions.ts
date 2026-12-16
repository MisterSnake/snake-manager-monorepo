import {ISnakeParams} from './../interfaces/snakeParams'
import { asRecord, num } from '../utils'

export class Dimensions implements ISnakeParams{
    constructor(public x: number | null = null,public  y:number | null = null){}

    /** A missing size reads as 0. */
    chargeConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject);
        this.x = num(c.size_x) ?? 0;
        this.y = num(c.size_y) ?? 0;
    } 
    getSnakeParams() {
        return  {  
            size_x: this.x
            ,size_y: this.y
        };
    }
}