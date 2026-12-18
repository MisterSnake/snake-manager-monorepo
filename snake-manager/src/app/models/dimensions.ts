import {ISnakeParams} from './../interfaces/snakeParams'
import { JsonObject, asRecord, num, unknownKeys, withUnknownKeys } from '../utils'

const OWNED_KEYS = ['size_x', 'size_y'];

export class Dimensions implements ISnakeParams{
    extra: JsonObject = {};

    constructor(public x: number | null = null,public  y:number | null = null){}

    /** A missing size reads as 0. */
    loadConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject);
        this.x = num(c.size_x) ?? 0;
        this.y = num(c.size_y) ?? 0;
        this.extra = unknownKeys(configurationObject, OWNED_KEYS);
    } 
    getSnakeParams() {
        return withUnknownKeys({
            size_x: this.x
            ,size_y: this.y
        }, this.extra);
    }
}