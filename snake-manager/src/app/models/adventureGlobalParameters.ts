import { Dimensions } from './dimensions'
import {ISnakeParams} from './../interfaces/snakeParams'
import { JsonObject, asRecord, isSet, num } from '../utils'

export class AdventureGlobalParameters implements ISnakeParams{ 

    chargeConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject);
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
            this.dimensions.chargeConfiguration(c.dimensions);
        }
    }

    getSnakeParams(): object | null {
        const returnValue: JsonObject = {}; 
        let hasValues = false;
        if(!this.enabled){
            return null;
        }
        if(this.winAt !== null){
            returnValue.finish_game_when = {quantity_maps: this.winAt};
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
        return hasValues ? returnValue : null;
        
    }
    enabled = true;
    winAt: number | null = null; 
    speed: number | null = null;
    difficulty: number | null = null;
    dimensions: Dimensions | null = null; 
}