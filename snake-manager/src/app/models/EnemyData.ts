import { Coordinates } from './coordinates';
import { eDirection } from '../enums/eDirection';
import { eEnemyType } from '../enums/eEnemyType';

/** An enemy placed on the board. Every field is required: an incomplete enemy is never built. */
export class EnemyData {

    coordinates: Coordinates
    direction: eDirection
    enemyType: eEnemyType

    constructor(i: number, j: number, direction: eDirection, enemyType: eEnemyType){
        this.direction = direction
        this.coordinates = new Coordinates(i,j)
        this.enemyType = enemyType
    }

    /** The enemy described by the game JSON, or null when its position or direction is missing. */
    static fromConfiguration(configurationObject: any, enemyType: eEnemyType): EnemyData | null {
        if(typeof configurationObject?.y === 'number' && typeof configurationObject.x === 'number' && typeof configurationObject.direction === 'string'){
            return new EnemyData(configurationObject.y, configurationObject.x, configurationObject.direction, enemyType)
        }
        return null
    }

    clone(): EnemyData {
        return new EnemyData(this.coordinates.i, this.coordinates.j, this.direction, this.enemyType)
    }

    getSnakeParams(): object {
        return {
            x: this.coordinates.j,
            y: this.coordinates.i,
            direction: this.direction.toString()
        }
    }
}
