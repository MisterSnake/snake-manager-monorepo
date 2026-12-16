import { IPresentableObject } from '../interfaces/presentableObject';
import { ISnakeParams } from '../interfaces/snakeParams';

export class MapRange implements ISnakeParams, IPresentableObject{
    
    from: number | null =  null
    to: number | null = null
    valid = false
    
    constructor(from: number | null = null, to: number | null = null){
        this.from = from
        this.to = to
        this.valid = this.from !== null  ||  this.to !== null
    }
    getPrint(): string {
        const freeText = 'free';
        if(this.from === null && this.to === null){
            return freeText;
        }
        return this.from !== this.to ? `[${this.from}-${this.to}]` : `${this.from}`
    }

    getSnakeParams(): number | object | null {
        const returnObject: any = {}
        if(this.from !== null ){
            returnObject.from = this.from
        }
        if(this.to !== null ){
            returnObject.to = this.to
        }
        return this.from !== this.to ? returnObject : this.from
    }
    
    chargeConfiguration(configurationObject: any): void {
        this.valid = false
        if(typeof configurationObject.from === 'number'){
            this.from = configurationObject.from
            this.valid = true
        }
        if(typeof configurationObject.to === 'number'){
            this.to = configurationObject.to
            this.valid = true
        }
    }

}