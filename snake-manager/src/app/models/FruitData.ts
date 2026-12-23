import { TemplateUse, editableUse } from './templateUse';
import { Guid } from 'guid-typescript';
import { IPresentableObject } from '../interfaces/presentableObject';
import { ISnakeParams } from '../interfaces/snakeParams';
import { MapRange } from './MapRange';
import { NumericExpression } from './numericExpression';
import { JsonObject, asRecord, isEditableExpression, isRecord, isSet, isTemplateUse, num, templatedKeys, unknownKeys, withTemplated, withUnknownKeys } from '../utils';
import { FailStrategyList, isFailStrategyValue } from './failStrategy';
import { Condition } from './condition';
import { EntityGraphics } from './sectionGraphics';
import { ItemOnEat, ItemOnPut, QueueMode, queueModeValue, readQueueMode } from './itemBehaviour';

const OWNED_KEYS = ['x', 'y', 'fail', 'conditions', 'on_put', 'on_eat', 'graphic', 'template', 'user_template', 'public_template', 'inner_template', 't_repeat', '_editor', 't_complement'];

export class FruitData implements ISnakeParams, IPresentableObject{

    iRange: MapRange | null = null
    jRange: MapRange | null = null
    iPoint: number | null = null
    jPoint: number | null = null
    extra: JsonObject = {}
    /** Owned keys holding a template use (or a value the editor cannot read), saved unchanged; an axis then reads as free. */
    templated: JsonObject = {}
    /** The item's own placement failure strategies (`fail`); null: it uses its map's. */
    fail: FailStrategyList | null = null
    /** When the item appears (`conditions`); null: always. */
    conditions: Condition | null = null
    /** How the item uses the queue while it has a condition; null when the loaded value cannot be read (kept as is). */
    queueMode: QueueMode | null = 'skip'
    /** The loaded `use_item_list_secuency`, saved unchanged while the mode is not edited. */
    private loadedQueue: unknown = undefined
    /** When the engine places it, and when the snake eats it; null: nothing set. */
    onPut: ItemOnPut | null = null
    onEat: ItemOnEat | null = null
    /** Its own look and its effect when eaten (`graphic`), which come before the map's. */
    graphic = EntityGraphics.ofItem(undefined)
    /**
     * The item templates (archetypes) the item is based on, in order: one is saved as `template`, several as
     * `t_complement` (a later template replaces the keys an earlier one also sets). The item's own keys always win.
     */
    bases: TemplateUse[] = []
    /** `t_repeat`: the game places that many copies of the item; null: one. */
    repeat: number | null = null
    /**
     * The item's name in the editor (`_editor.name`, which the engine ignores), unique in its list; null: the item is
     * shown by its coordinates.
     */
    name: string | null = null
    /** `_editor`'s other keys. */
    private editorExtra: JsonObject = {}
    /** Where the engine puts a template-based item on an axis it leaves free (not saved; see WallsComponent). */
    resolvedI: number | null = null
    resolvedJ: number | null = null
    /** True when a template puts it where only the game knows: it is then not drawn. */
    resolvedUnknown = false;
    /** The `graphic` its templates give it, as the engine resolves them (not saved; see WallsComponent). */
    resolvedGraphic: unknown = undefined
    readonly id: string;
    /** True when a coordinate is a variable or a calculation. */
    get calculatedPosition(): boolean{
        return this.resolvedUnknown
            || [this.templated['x'], this.templated['y'], ...[this.iRange, this.jRange].flatMap(range => [range?.templated['from'], range?.templated['to']])]
                .some(isEditableExpression)
    }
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
            templated: structuredClone(this.templated),
            fail: this.fail?.clone() ?? null,
            conditions: this.conditions?.clone() ?? null,
            queueMode: this.queueMode,
            loadedQueue: structuredClone(this.loadedQueue),
            onPut: this.onPut?.clone() ?? null,
            onEat: this.onEat?.clone() ?? null,
            graphic: this.graphic.clone('graphic'),
            bases: this.bases.flatMap(base => TemplateUse.fromConfiguration(base.getSnakeParams()) ?? []),
            repeat: this.repeat,
            name: this.name,
            editorExtra: structuredClone(this.editorExtra),
            resolvedI: this.resolvedI,
            resolvedJ: this.resolvedJ,
            resolvedUnknown: this.resolvedUnknown,
            resolvedGraphic: this.resolvedGraphic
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
        const fail = this.fail?.getSnakeParams() ?? null
        if(fail !== null){
            returnValue.fail = fail
        }
        if(this.conditions !== null){
            returnValue.conditions = this.conditionsWithQueue(this.conditions.getSnakeParams())
        }
        const onPut = this.onPut?.getSnakeParams() ?? null
        if(onPut !== null){
            returnValue.on_put = onPut
        }
        const onEat = this.onEat?.getSnakeParams() ?? null
        if(onEat !== null){
            returnValue.on_eat = onEat
        }
        Object.assign(returnValue, this.graphic.entries('graphic'))
        if(this.repeat !== null){
            returnValue.t_repeat = this.repeat
        }
        const editor: JsonObject = { ...this.editorExtra, ...(this.name === null ? {} : { name: this.name }) }
        if(Object.keys(editor).length > 0){
            returnValue._editor = editor
        }
        if(this.bases.length === 1){
            return withUnknownKeys(withTemplated({ ...this.bases[0].reference(), ...returnValue }, this.templated), this.extra);
        }
        if(this.bases.length > 1){
            const complement = this.bases.map(base => base.reference())
            return withUnknownKeys(withTemplated({ t_complement: complement, ...returnValue }, this.templated), this.extra);
        }
        return withUnknownKeys(withTemplated(returnValue, this.templated), this.extra);
    }

    /** The queue mode is saved inside an object condition; a yes/no condition cannot hold it. */
    private conditionsWithQueue(conditions: unknown): unknown {
        const queue = this.queueMode === null || this.queueMode === readQueueMode(this.loadedQueue) ? this.loadedQueue : queueModeValue(this.queueMode)
        return queue !== undefined && isRecord(conditions) ? { ...conditions, use_item_list_secuency: structuredClone(queue) } : conditions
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
            yText = this.keptText('y') ?? freeText;
        }
        if(this.jRange !== null ){
            xText =  this.jRange.getDisplayText();
           
        }else if(this.jPoint !== null){
            xText =  `${this.jPoint}`;
        }else{
            xText = this.keptText('x') ?? freeText;
        }
        if(xText === freeText && yText === freeText){
            return freeText;
        }
        return `x: ${xText}  y: ${yText}`;
    }

    /** A variable or calculation as a coordinate, in words. */
    private keptText(axis: 'x' | 'y'): string | null {
        const kept = this.templated[axis]
        return isEditableExpression(kept) ? NumericExpression.load(kept).describe() : null
    }

    /** Takes the queue mode out of an object condition and reads the rest. */
    private loadConditions(value: unknown): void {
        this.conditions = null
        this.queueMode = 'skip'
        this.loadedQueue = undefined
        if(value === undefined || this.templated.conditions !== undefined){
            return
        }
        if(isRecord(value) && value.use_item_list_secuency !== undefined){
            const { use_item_list_secuency, ...rest } = value
            this.loadedQueue = structuredClone(use_item_list_secuency)
            this.queueMode = readQueueMode(use_item_list_secuency)
            value = rest
        }
        this.conditions = Condition.load(value)
    }

    private loadEvent<T extends ItemOnPut | ItemOnEat>(value: unknown, key: string, event: T): T | null {
        if(value === undefined || this.templated[key] !== undefined){
            return null
        }
        if(!isRecord(value)){
            this.templated[key] = structuredClone(value)
            return null
        }
        event.loadConfiguration(value)
        return event
    }

    /** Each axis is a point (a number), a range (`{from, to}`), or free (missing). */
    loadConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject)
        this.iRange = null
        this.jRange = null
        this.extra = unknownKeys(configurationObject, OWNED_KEYS)
        this.templated = templatedKeys(configurationObject, OWNED_KEYS)
        // a condition is not a numeric field: its editor keeps what it cannot read, and lets the author replace it
        if(!isTemplateUse(this.templated.conditions)){
            delete this.templated.conditions
        }
        // a template use there is the item's look
        delete this.templated.graphic
        this.graphic = EntityGraphics.ofItem(c.graphic)
        this.fail = null
        if(isSet(c.fail) && this.templated.fail === undefined){
            if(isFailStrategyValue(c.fail)){
                this.fail = FailStrategyList.from(c.fail)
            }else{
                this.templated.fail = structuredClone(c.fail)
            }
        }
        this.loadConditions(c.conditions)
        this.bases = []
        // the keys that name the item's own template; both at once cannot be read
        const referenceKeys = (['template', 'user_template', 'public_template', 'inner_template'] as const).filter(key => isSet(c[key]))
        const keepReferences = () => referenceKeys.forEach(key => this.templated[key] = structuredClone(c[key]))
        if(referenceKeys.length > 0 && c.t_complement === undefined){
            const base = referenceKeys.length === 1 ? TemplateUse.fromConfiguration({ [referenceKeys[0]]: c[referenceKeys[0]] }) : null
            if(base !== null && base.name !== null){
                this.bases = [base]
            }else{
                keepReferences()
            }
        }else if(c.t_complement !== undefined){
            const bases = Array.isArray(c.t_complement) && referenceKeys.length === 0 ? readBases(c.t_complement) : null
            if(bases !== null){
                this.bases = bases
            }else{
                // a list the editor cannot read (base_template, plain objects, ...): kept unchanged and shown read-only
                this.templated.t_complement = structuredClone(c.t_complement)
                keepReferences()
            }
        }
        this.repeat = null
        if(isSet(c.t_repeat)){
            const repeat = num(c.t_repeat)
            if(repeat !== null && Number.isInteger(repeat) && repeat >= 1){
                this.repeat = repeat
            }else{
                this.templated.t_repeat = structuredClone(c.t_repeat)
            }
        }
        if(c._editor !== undefined && !isRecord(c._editor)){
            // not an object: kept as loaded (a templated key is saved unchanged)
            this.templated._editor = structuredClone(c._editor)
        }
        const { name, ...editorExtra } = asRecord(c._editor)
        this.name = typeof name === 'string' && name.trim() !== '' ? name.trim() : null
        this.editorExtra = structuredClone(editorExtra)
        if(this.name === null && name !== undefined){
            this.editorExtra.name = structuredClone(name)
        }
        this.onPut = this.loadEvent(c.on_put, 'on_put', new ItemOnPut())
        this.onEat = this.loadEvent(c.on_eat, 'on_eat', new ItemOnEat())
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

/** The templates of a `t_complement` list when each element is a plain `template` or library use naming its template; else null. */
function readBases(list: readonly unknown[]): TemplateUse[] | null {
    const bases = list.map(element => {
        const use = editableUse(element)
        return use !== null && Object.keys(use.overrides).length === 0 ? use : null
    })
    return bases.length > 0 && bases.every(use => use !== null) ? bases.filter(use => use !== null) : null
}
