import { Dimensions } from './dimensions'
import {ISnakeParams} from './../interfaces/snakeParams'

export class AdventureGlobalParameters implements ISnakeParams{ 

    chargeConfiguration(configurationObject: any): void {
        if(typeof  configurationObject.finish_game_when !== 'undefined' &&  configurationObject.finish_game_when !== null){
            if(typeof configurationObject.finish_game_when.quantity_maps === 'number'){
                this.winAt = configurationObject.finish_game_when.quantity_maps;
            }
        }
        if(typeof  configurationObject.game_speed === 'number'){
            this.speed = configurationObject.game_speed ;
        }
        if(typeof  configurationObject.difficulty === 'number'){
            this.difficulty = configurationObject.difficulty; 
        }
        if(typeof configurationObject.dimensions !== 'undefined' &&  configurationObject.dimensions !== null){
            this.dimensions = new Dimensions();
            this.dimensions.chargeConfiguration(configurationObject.dimensions);
        }
    }

    getSnakeParams(): object | null {
        const returnValue: any = {}; 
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