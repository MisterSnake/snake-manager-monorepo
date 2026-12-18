import { IPresentableObject } from '../interfaces/presentableObject';
import { ISnakeParams } from '../interfaces/snakeParams';
import { JsonObject, asRecord, hasKeys, num, templatedKeys, unknownKeys, withTemplated, withUnknownKeys } from '../utils';

const OWNED_KEYS = ['from', 'to'];

export class MapRange implements ISnakeParams, IPresentableObject{

    from: number | null =  null
    to: number | null = null
    valid = false
    extra: JsonObject = {}
    /** `from` or `to` holding a template use, saved unchanged (that end reads as free). */
    templated: JsonObject = {}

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
        // a plain number cannot carry other keys
        return this.from !== this.to || hasKeys(this.extra) || hasKeys(this.templated)
            ? withUnknownKeys(withTemplated(returnObject, this.templated), this.extra)
            : this.from
    }

    loadConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject)
        this.valid = false
        this.extra = unknownKeys(configurationObject, OWNED_KEYS)
        this.templated = templatedKeys(configurationObject, OWNED_KEYS)
        if(hasKeys(this.templated)){
            this.valid = true
        }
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
