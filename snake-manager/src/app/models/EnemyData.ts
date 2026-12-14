import { Coordinates } from './coordinates';
import { eDirection } from '../enums/eDirection';
import { eEnemyType } from '../enums/eEnemyType';
import { ISnakeParams } from '../interfaces/snakeParams';

export class EnemyData implements ISnakeParams{
    
    coordinates?: Coordinates = null
    direction?: eDirection = null
    enemyType?: eEnemyType = null
    get IsOk(){
        return this.coordinates !== null && this.direction !== null && this.enemyType !== null
    }

    constructor(i: number = null, j: number = null, direction: eDirection = null, enemyType: eEnemyType = null){
        this.direction = direction
        this.coordinates = new Coordinates(i,j)
        this.enemyType = enemyType
    }
    clone(): EnemyData {
        return new EnemyData(this.coordinates.i, this.coordinates.j, this.direction, this.enemyType)
    }

    getSnakeParams(): number | object {
        return {
            x: this.coordinates.j,
            y: this.coordinates.i,
            direction: this.direction.toString()
        }
    }
    chargeConfiguration(configurationObject: any): void {
        if(typeof configurationObject.y === 'number' && typeof configurationObject.x === 'number' && typeof configurationObject.direction === 'string'){
            this.coordinates = new Coordinates(configurationObject.y,configurationObject.x)
            this.direction = configurationObject.direction
        }
        return null
    }
}