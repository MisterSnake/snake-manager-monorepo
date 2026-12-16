import { Guid } from 'guid-typescript';
import { IPresentableObject } from '../interfaces/presentableObject';
import { ISnakeParams } from '../interfaces/snakeParams';
import { Coordinates } from './coordinates';
import { MapRange } from './MapRange';

export class FruitData implements ISnakeParams, IPresentableObject{

    iRange: MapRange = null
    jRange: MapRange = null
    iPoint: number = null
    jPoint: number = null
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
    get fromI() : number {
        return this.useIRange ? this.iRange?.from :this.iPoint 
    }
    get fromJ() : number {
        return this.useJRange ? this.jRange?.from :this.jPoint
    }
    get toI() : number {
        return this.useIRange ? this.iRange?.to :this.iPoint 
    }
    get toJ() : number {
        return this.useJRange ? this.jRange?.to :this.jPoint
    }
    get isInverseI():boolean{
        return this.useIRange && this.fromI > this.toI;
    }
    get isInverseJ():boolean{
        return this.useJRange && this.fromJ > this.toJ;
    }


    constructor(i: number = null, j: number = null, useRanges = false, toI : number = null, toJ: number = null){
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
            iRange: this.iRange === null ? null : Object.assign(new MapRange(), this.iRange),
            jRange: this.jRange === null ? null : Object.assign(new MapRange(), this.jRange)
        })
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

    private static cropAxis(point: number, range: MapRange, size: number): { point: number, range: MapRange } | null {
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
        return { point: null, range: new MapRange(range.from, to) }
    }

    getSnakeParams(): number | object {
        let y: any
        let x: any
        const returnValue : any = {}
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
        ///add here rest of the fruit configration of the fruit
        return returnValue;
    }

    getPrint(): string {
        let yText: string 
        let xText: any
        const freeText = 'free';
        if(this.iRange !== null ){
            yText =  this.iRange.getPrint();
           
        }else if(this.iPoint !== null){
            yText =  `${this.iPoint}`;
        }else{
            yText = freeText;
        }
        if(this.jRange !== null ){
            xText =  this.jRange.getPrint();
           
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

    chargeConfiguration(configurationObject: any): void {
        this.iRange = null
        this.jRange = null
        this.iPoint = null
        this.jPoint = null
        if(typeof configurationObject.x === 'number'){
            this.jPoint = configurationObject.x
        }else if(typeof configurationObject.x === 'object'){
            const jRange = new MapRange() 
            jRange.chargeConfiguration(configurationObject.x)
            if(jRange.valid){
                this.jRange = jRange
            }
        }
        if(typeof configurationObject.y === 'number'){
            this.iPoint = configurationObject.y
        }else if(typeof configurationObject.y === 'object'){
            const iRange = new MapRange() 
            iRange.chargeConfiguration(configurationObject.y)
            if(iRange.valid){
                this.iRange = iRange
            }
        }

    }

}