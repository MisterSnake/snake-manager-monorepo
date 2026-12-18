import { Dimensions } from './dimensions'
import {ISnakeParams} from './../interfaces/snakeParams'
import { JsonObject, asRecord, hasKeys, isSet, num, unknownKeys, withUnknownKeys } from '../utils'

const OWNED_KEYS = ['finish_game_when', 'game_speed', 'difficulty', 'dimensions'];
const FINISH_OWNED_KEYS = ['quantity_maps'];

export class AdventureGlobalParameters implements ISnakeParams{ 

    loadConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject);
        this.extra = unknownKeys(c, OWNED_KEYS);
        this.finishExtra = unknownKeys(c.finish_game_when, FINISH_OWNED_KEYS);
        const winAt = num(asRecord(c.finish_game_when).quantity_maps);
        if(winAt !== null){
            this.winAt = winAt;
        }
        const speed = num(c.game_speed);
        if(speed !== null){
            this.speed = speed;
        }
        const difficulty = num(c.difficulty);
        if(difficulty !== null){
            this.difficulty = difficulty;
        }
        if(isSet(c.dimensions)){
            this.dimensions = new Dimensions();
            this.dimensions.loadConfiguration(c.dimensions);
        }
    }

    getSnakeParams(): object | null {
        const returnValue: JsonObject = {}; 
        let hasValues = false;
        if(!this.enabled){
            return null;
        }
        const finishWhen: JsonObject = this.winAt === null ? {} : {quantity_maps: this.winAt};
        if(this.winAt !== null || hasKeys(this.finishExtra)){
            returnValue.finish_game_when = withUnknownKeys(finishWhen, this.finishExtra);
            hasValues = true;
        }
        if(this.speed !== null){
            returnValue.game_speed = this.speed;
            hasValues = true;
        }
        if(this.difficulty !== null){
            returnValue.difficulty  = this.difficulty;
            hasValues = true;
        }
        if(this.dimensions !== null){
            returnValue.dimensions = this.dimensions.getSnakeParams();
            hasValues = true;
        }
        return hasValues || hasKeys(this.extra) ? withUnknownKeys(returnValue, this.extra) : null;
        
    }
    enabled = true;
    extra: JsonObject = {};
    private finishExtra: JsonObject = {};
    winAt: number | null = null; 
    speed: number | null = null;
    difficulty: number | null = null;
    dimensions: Dimensions | null = null; 
}