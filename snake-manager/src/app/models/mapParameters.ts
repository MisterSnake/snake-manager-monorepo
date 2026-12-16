import {ISnakeParams} from './../interfaces/snakeParams'
import { OnDieParameters } from './onDieParameters';
import { Dimensions } from './dimensions';
import { EnemyDefinitions } from './enemyDefinitions';
import { Quantity } from './quantity';
import { WallParameters } from './wallsParameters';

export class MapParameters implements ISnakeParams {


    gameSpeed: number | null = null;
    simultaneousFruit: Quantity | null = null; 
    fruitRequired: Quantity | null = null;
    onDieParameters: OnDieParameters | null = null;  
    dimensions: Dimensions | null = null; 
    enemyDefinitions: EnemyDefinitions | null = null; 
    walls: WallParameters | null = null;

    chargeConfiguration(configurationObject: any): void {  
        if(typeof configurationObject.game_speed === 'number' ){
            this.gameSpeed = configurationObject.game_speed;
        }
        if(typeof configurationObject.simultaneous_fruits !== 'undefined' && configurationObject.simultaneous_fruits !== null){
            this.simultaneousFruit = new Quantity();
            this.simultaneousFruit.chargeConfiguration(configurationObject.simultaneous_fruits);
        }
        if(typeof configurationObject.on_die !== 'undefined' && configurationObject.on_die !== null){
            this.onDieParameters = new OnDieParameters();
            this.onDieParameters.chargeConfiguration(configurationObject.on_die);
        }
        if(typeof configurationObject.walls !== 'undefined' && configurationObject.walls !== null){
            this.walls = new WallParameters();
            this.walls.chargeConfiguration(configurationObject);
        }else if(typeof configurationObject.dimensions !== 'undefined' && configurationObject.dimensions !== null){
            this.dimensions = new Dimensions();
            this.dimensions.chargeConfiguration(configurationObject.dimensions);
        }
        if(typeof configurationObject.fruit_required !== 'undefined' && configurationObject.fruit_required !== null){
            this.fruitRequired = new Quantity();
            this.fruitRequired.chargeConfiguration(configurationObject.fruit_required);
        }
        if(typeof configurationObject.enemy_details !== 'undefined' && configurationObject.enemy_details !== null){
            this.enemyDefinitions = new EnemyDefinitions();
            this.enemyDefinitions.chargeConfiguration(configurationObject.enemy_details);

        }

    }

    getSnakeParams(): object | null {
        const param: any = {};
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
        return hasParameters? param: null;
    }


}