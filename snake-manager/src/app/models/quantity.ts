import { JsonObject, asRecord, bool, hasKeys, isEditableExpression, num, templatedKeys, unknownKeys, withTemplated, withUnknownKeys } from '../utils';

const OWNED_KEYS = ['min', 'max', '_editor'];

export class Quantity{
    
    value1 : number | null = null;
    value2 : number | null = null;
    boardSync = false;
    /** An engine variable or a calculation in place of the whole quantity; `value1` and `value2` are then null. */
    fixed: unknown = undefined;
    extra: JsonObject = {};
    /** `min` or `max` holding a template use, a variable or a calculation (that bound reads as missing). */
    templated: JsonObject = {};

    /** A fixed number (or variable or calculation), or `{min, max}` (either may be missing) plus the editor-only `_editor.board_sync`. */
    loadConfiguration(configurationObject: unknown): void {
        this.value1 = null;
        this.value2 = null;
        this.fixed = undefined;
        if(isEditableExpression(configurationObject)){
            this.fixed = structuredClone(configurationObject);
            this.extra = {};
            this.templated = {};
            return;
        }
        this.extra = unknownKeys(configurationObject, OWNED_KEYS);
        this.templated = templatedKeys(configurationObject, OWNED_KEYS);
        if(typeof configurationObject === 'number'){
            this.value1 = configurationObject;
            this.value2 = configurationObject;
            return;
        }
        const c = asRecord(configurationObject);
        this.value1 = num(c.min);
        this.value2 = num(c.max);
        const boardSync = bool(asRecord(c._editor).board_sync);
        if(boardSync !== null){
            this.boardSync = boardSync;
        }
    }

    getSnakeParams(): unknown {
        if(this.fixed !== undefined){
            const fixed = structuredClone(this.fixed);
            // a plain value cannot carry other keys
            return hasKeys(this.extra) ? withUnknownKeys({ min: fixed, max: structuredClone(fixed) }, this.extra) : fixed;
        }
        if((typeof this.value1 !== 'number' || isNaN(this.value1)) && (typeof this.value2 !== 'number'|| isNaN(this.value2))){
            return hasKeys(this.extra) || hasKeys(this.templated) ? withUnknownKeys(withTemplated({}, this.templated), this.extra) : null;
        }
        // a plain number cannot carry other keys
        if(typeof this.value1 === 'number' &&  !isNaN(this.value1) && this.value1 === this.value2 && !this.boardSync && !hasKeys(this.extra) && !hasKeys(this.templated)){
            return this.value1;
        }
        const returnValue: JsonObject = {};
        if( typeof this.value1 === 'number' &&  !isNaN(this.value1)){
            returnValue.min = this.value1;
        }
        if( typeof this.value2 === 'number' &&  !isNaN(this.value2)){
            returnValue.max = this.value2;
        }
        if(this.boardSync){
            returnValue._editor = {board_sync : true};
        }
        return withUnknownKeys(withTemplated(returnValue, this.templated), this.extra);
    }



}