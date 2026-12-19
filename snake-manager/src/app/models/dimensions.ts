import {ISnakeParams} from './../interfaces/snakeParams'
import { JsonObject, asRecord, num, templatedKeys, unknownKeys, withTemplated, withUnknownKeys } from '../utils'

const OWNED_KEYS = ['size_x', 'size_y'];

export class Dimensions implements ISnakeParams{
    extra: JsonObject = {};
    /** Owned keys holding a template use, saved unchanged (their size reads as 0). */
    templated: JsonObject = {};

    constructor(public x: number | null = null,public  y:number | null = null){}

    /** A missing size reads as 0. */
    loadConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject);
        this.x = num(c.size_x) ?? 0;
        this.y = num(c.size_y) ?? 0;
        this.extra = unknownKeys(configurationObject, OWNED_KEYS);
        this.templated = templatedKeys(configurationObject, OWNED_KEYS);
    }
    getSnakeParams() {
        return withUnknownKeys(withTemplated({
            size_x: this.x
            ,size_y: this.y
        }, this.templated), this.extra);
    }
}
