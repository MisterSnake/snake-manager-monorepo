import { IPresentableObject } from '../interfaces/presentableObject';
import { ISnakeParams } from '../interfaces/snakeParams';
import { NumericExpression } from './numericExpression';
import { JsonObject, asRecord, hasKeys, isEditableExpression, num, templatedKeys, unknownKeys, withTemplated, withUnknownKeys } from '../utils';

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
        const from = this.endText('from');
        const to = this.endText('to');
        if(from === null && to === null){
            return 'free';
        }
        return from !== to ? `[${from ?? 'free'}-${to ?? 'free'}]` : `${from}`
    }

    /** An end as text, a variable or calculation in words; null when it is free. */
    private endText(end: 'from' | 'to'): string | null {
        const kept = this.templated[end];
        if(isEditableExpression(kept)){
            return NumericExpression.load(kept).describe();
        }
        return this[end] === null ? null : String(this[end]);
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
