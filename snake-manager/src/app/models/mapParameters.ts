import {ISnakeParams} from './../interfaces/snakeParams'
import { JsonObject, asRecord, hasKeys, isSet, num, unknownKeys, withUnknownKeys } from '../utils'
import { OnDieParameters } from './onDieParameters';
import { Dimensions } from './dimensions';
import { EnemyDefinitions } from './enemyDefinitions';
import { Quantity } from './quantity';
import { WallParameters } from './wallsParameters';

// The whole map section, including the keys WallParameters and Dimensions read for it.
const OWNED_KEYS = ['game_speed', 'simultaneous_fruits', 'fruit_required', 'on_die', 'walls', 'snake', 'fruit_list',
    'dimensions', 'enemy_details'];

export class MapParameters implements ISnakeParams {


    gameSpeed: number | null = null;
    simultaneousFruit: Quantity | null = null; 
    fruitRequired: Quantity | null = null;
    onDieParameters: OnDieParameters | null = null;  
    dimensions: Dimensions | null = null; 
    enemyDefinitions: EnemyDefinitions | null = null; 
    walls: WallParameters | null = null;
    extra: JsonObject = {};

    loadConfiguration(configurationObject: unknown): void {  
        const c = asRecord(configurationObject);
        this.extra = unknownKeys(c, OWNED_KEYS);
        const gameSpeed = num(c.game_speed);
        if(gameSpeed !== null){
            this.gameSpeed = gameSpeed;
        }
        if(isSet(c.simultaneous_fruits)){
            this.simultaneousFruit = new Quantity();
            this.simultaneousFruit.loadConfiguration(c.simultaneous_fruits);
        }
        if(isSet(c.on_die)){
            this.onDieParameters = new OnDieParameters();
            this.onDieParameters.loadConfiguration(c.on_die);
        }
        if(isSet(c.walls)){
            // the walls, the snake and the fruit list are all keys of the map itself
            this.walls = new WallParameters();
            this.walls.loadConfiguration(c);
        }else if(isSet(c.dimensions)){
            this.dimensions = new Dimensions();
            this.dimensions.loadConfiguration(c.dimensions);
        }
        if(isSet(c.fruit_required)){
            this.fruitRequired = new Quantity();
            this.fruitRequired.loadConfiguration(c.fruit_required);
        }
        if(isSet(c.enemy_details)){
            this.enemyDefinitions = new EnemyDefinitions();
            this.enemyDefinitions.loadConfiguration(c.enemy_details);
        }
    }

    getSnakeParams(): JsonObject | null {
        const param: JsonObject = {};
        let hasParameters = false;
        if(this.gameSpeed !== null){
            param.game_speed =this.gameSpeed;
            hasParameters = true;
        } 
        if(this.simultaneousFruit !== null){
            const simultaneousFruit = this.simultaneousFruit.getSnakeParams();
            if(simultaneousFruit !== null){
                param.simultaneous_fruits = simultaneousFruit;
                hasParameters = true;
            }
        }
        if(this.fruitRequired !== null){
            const fruitRequired = this.fruitRequired.getSnakeParams();
            if(fruitRequired !== null){
                param.fruit_required = fruitRequired;
                hasParameters = true;
            }
        }

        if(this.walls !== null){
            const boardResult = this.walls.getSnakeParams();
            if(boardResult.walls !== null){
                param.walls = boardResult.walls;
                hasParameters = true;
            }
            if(boardResult.snake !== null){
                param.snake = boardResult.snake;
            }
            if(boardResult.fruit_list !== null){
                param.fruit_list = boardResult.fruit_list
            }

        }else if(this.dimensions !== null){
            param.dimensions = this.dimensions.getSnakeParams();
            hasParameters = true;
        }
        if(this.onDieParameters !== null){
            param.on_die =this.onDieParameters.getSnakeParams();
            hasParameters = true;
        }

        if(this.enemyDefinitions !== null){
            const enemyDetails = this.enemyDefinitions.getSnakeParams();
            if(enemyDetails !== null){
                param.enemy_details = enemyDetails;
                hasParameters = true;
            }
        }
        return hasParameters || hasKeys(this.extra) ? withUnknownKeys(param, this.extra) : null;
    }


}