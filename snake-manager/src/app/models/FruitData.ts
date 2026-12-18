import { Guid } from 'guid-typescript';
import { IPresentableObject } from '../interfaces/presentableObject';
import { ISnakeParams } from '../interfaces/snakeParams';
import { MapRange } from './MapRange';
import { JsonObject, asRecord, num, templatedKeys, unknownKeys, withTemplated, withUnknownKeys } from '../utils';

const OWNED_KEYS = ['x', 'y'];

export class FruitData implements ISnakeParams, IPresentableObject{

    iRange: MapRange | null = null
    jRange: MapRange | null = null
    iPoint: number | null = null
    jPoint: number | null = null
    extra: JsonObject = {}
    /** `x` or `y` holding a template use, saved unchanged (that axis reads as free). */
    templated: JsonObject = {}
    readonly id: string;
    get usePoint(): boolean{ 
        return this.iPoint !== null && this.jPoint !== null
    }
    get freeRange(): boolean{
        return this.entireIRange && this.entireJRange
    }
    get entireIRange(): boolean{
        return this.iPoint === null && this.iRange === null
    }
    get entireJRange(): boolean{
        return this.jPoint === null && this.jRange === null
    }
    get useIRange(){
        return this.iRange !== null
    }
    get useJRange(){
        return this.jRange !== null
    }
    // null when that end of the axis is free.
    get fromI() : number | null {
        return this.iRange !== null ? this.iRange.from :this.iPoint 
    }
    get fromJ() : number | null {
        return this.jRange !== null ? this.jRange.from :this.jPoint
    }
    get toI() : number | null {
        return this.iRange !== null ? this.iRange.to :this.iPoint 
    }
    get toJ() : number | null {
        return this.jRange !== null ? this.jRange.to :this.jPoint
    }
    get isInverseI():boolean{
        return FruitData.isInverse(this.iRange);
    }
    get isInverseJ():boolean{
        return FruitData.isInverse(this.jRange);
    }

    // A wrapped range (from > to). A range with a free end is never inverse, as before (null compared as 0).
    private static isInverse(range: MapRange | null): boolean {
        return range !== null && (range.from ?? 0) > (range.to ?? 0);
    }


    constructor(i: number | null = null, j: number | null = null, useRanges = false, toI : number | null = null, toJ: number | null = null){
        this.id = Guid.create().toString();
        const useIRange = useRanges && i !== toI 
        const useJRange = useRanges && j !== toJ
        if(useIRange){
            const iRange = new MapRange(i,toI)
            if(iRange.valid){
                this.iRange = iRange
            }
        }else{
            this.iPoint = i
        }
        if(useJRange){
            const jRange = new MapRange(j,toJ)
            if(jRange.valid){
                this.jRange = jRange
            }
        }else{
            this.jPoint = j
        }
    }



    clone(): FruitData {
        // keeps the same id so list tracking stays stable between editor and model
        return Object.assign(new FruitData(), {
            id: this.id,
            iPoint: this.iPoint,
            jPoint: this.jPoint,
            iRange: FruitData.cloneRange(this.iRange),
            jRange: FruitData.cloneRange(this.jRange),
            extra: structuredClone(this.extra),
            templated: structuredClone(this.templated)
        })
    }

    private static cloneRange(range: MapRange | null): MapRange | null {
        return range === null ? null : Object.assign(new MapRange(), range, { extra: structuredClone(range.extra), templated: structuredClone(range.templated) })
    }

    /**
     * The fruit fitted to a grid of the given size, or null when it no longer fits. Each axis is handled on its own:
     * a point outside the grid drops the fruit, a range is clamped to the last cell (and dropped if it starts
     * outside), and a free axis stays free. Keeps the same id.
     */
    croppedTo(dimensionX: number, dimensionY: number): FruitData | null {
        const i = FruitData.cropAxis(this.iPoint, this.iRange, dimensionY)
        const j = FruitData.cropAxis(this.jPoint, this.jRange, dimensionX)
        if(i === null || j === null){
            return null
        }
        return Object.assign(this.clone(), { iPoint: i.point, iRange: i.range, jPoint: j.point, jRange: j.range })
    }

    private static cropAxis(point: number | null, range: MapRange | null, size: number): { point: number | null, range: MapRange | null } | null {
        if(point !== null){
            return point < size ? { point, range: null } : null
        }
        if(range === null){
            return { point: null, range: null }
        }
        if(range.from !== null && range.from >= size){
            return null
        }
        // a wrapped range (from > to) always has to < from < size, so only a forward range gets clamped
        const to = range.to !== null && range.to >= size ? size - 1 : range.to
        if(range.from !== null && range.from === to){
            return { point: to, range: null }
        }
        return { point: null, range: Object.assign(new MapRange(range.from, to), { extra: structuredClone(range.extra), templated: structuredClone(range.templated) }) }
    }

    getSnakeParams(): JsonObject {
        const returnValue : JsonObject = {}
        if(this.iRange !== null ){
            returnValue.y =  this.iRange.getSnakeParams()
           
        }else if(this.iPoint !== null){
            returnValue.y =  this.iPoint
        }
        if(this.jRange !== null ){
            returnValue.x =  this.jRange.getSnakeParams()
           
        }else if(this.jPoint !== null){
            returnValue.x =  this.jPoint
        }
        return withUnknownKeys(withTemplated(returnValue, this.templated), this.extra);
    }

    getDisplayText(): string {
        let yText: string 
        let xText: string
        const freeText = 'free';
        if(this.iRange !== null ){
            yText =  this.iRange.getDisplayText();
           
        }else if(this.iPoint !== null){
            yText =  `${this.iPoint}`;
        }else{
            yText = freeText;
        }
        if(this.jRange !== null ){
            xText =  this.jRange.getDisplayText();
           
        }else if(this.jPoint !== null){
            xText =  `${this.jPoint}`;
        }else{
            xText = freeText;
        }
        if(xText === freeText && yText === freeText){
            return freeText;
        }
        return `x: ${xText}  y: ${yText}`;
    }

    /** Each axis is a point (a number), a range (`{from, to}`), or free (missing). */
    loadConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject)
        this.iRange = null
        this.jRange = null
        this.extra = unknownKeys(configurationObject, OWNED_KEYS)
        this.templated = templatedKeys(configurationObject, OWNED_KEYS)
        this.jPoint = num(c.x)
        if(this.jPoint === null && typeof c.x === 'object' && this.templated.x === undefined){
            const jRange = new MapRange() 
            jRange.loadConfiguration(c.x)
            if(jRange.valid){
                this.jRange = jRange
            }
        }
        this.iPoint = num(c.y)
        if(this.iPoint === null && typeof c.y === 'object' && this.templated.y === undefined){
            const iRange = new MapRange() 
            iRange.loadConfiguration(c.y)
            if(iRange.valid){
                this.iRange = iRange
            }
        }
    }

}