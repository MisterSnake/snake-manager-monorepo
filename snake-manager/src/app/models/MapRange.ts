import { IPresentableObject } from '../interfaces/presentableObject';
import { ISnakeParams } from '../interfaces/snakeParams';
import { JsonObject, asRecord, num } from '../utils';

export class MapRange implements ISnakeParams, IPresentableObject{
    
    from: number | null =  null
    to: number | null = null
    valid = false
    
    constructor(from: number | null = null, to: number | null = null){
        this.from = from
        this.to = to
        this.valid = this.from !== null  ||  this.to !== null
    }
    getDisplayText(): string {
        const freeText = 'free';
        if(this.from === null && this.to === null){
            return freeText;
        }
        return this.from !== this.to ? `[${this.from}-${this.to}]` : `${this.from}`
    }

    getSnakeParams(): number | object | null {
        const returnObject: JsonObject = {}
        if(this.from !== null ){
            returnObject.from = this.from
        }
        if(this.to !== null ){
            returnObject.to = this.to
        }
        return this.from !== this.to ? returnObject : this.from
    }
    
    loadConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject)
        this.valid = false
        const from = num(c.from)
        if(from !== null){
            this.from = from
            this.valid = true
        }
        const to = num(c.to)
        if(to !== null){
            this.to = to
            this.valid = true
        }
    }

}