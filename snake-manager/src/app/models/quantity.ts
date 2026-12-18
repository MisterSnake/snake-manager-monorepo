import { ISnakeParams } from '../interfaces/snakeParams';
import { JsonObject, asRecord, bool, hasKeys, num, unknownKeys, withUnknownKeys } from '../utils';

const OWNED_KEYS = ['min', 'max', '_editor'];

export class Quantity implements ISnakeParams{
    
    value1 : number | null = null;
    value2 : number | null = null;
    boardSync = false;
    extra: JsonObject = {};

    /** A fixed number, or `{min, max}` (either may be missing) plus the editor-only `_editor.board_sync`. */
    loadConfiguration(configurationObject: unknown): void {
        this.value1 = null;
        this.value2 = null;
        this.extra = unknownKeys(configurationObject, OWNED_KEYS);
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

    getSnakeParams(): object| number | null {
        if((typeof this.value1 !== 'number' || isNaN(this.value1)) && (typeof this.value2 !== 'number'|| isNaN(this.value2))){
            return hasKeys(this.extra) ? withUnknownKeys({}, this.extra) : null;
        }
        // a plain number cannot carry other keys
        if(typeof this.value1 === 'number' &&  !isNaN(this.value1) && this.value1 === this.value2 && !this.boardSync && !hasKeys(this.extra)){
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
        return withUnknownKeys(returnValue, this.extra);
    }



}