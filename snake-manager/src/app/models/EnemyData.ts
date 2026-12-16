import { Coordinates } from './coordinates';
import { eDirection } from '../enums/eDirection';
import { eEnemyType } from '../enums/eEnemyType';
import { asRecord, num, str } from '../utils';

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
    static fromConfiguration(configurationObject: unknown, enemyType: eEnemyType): EnemyData | null {
        const c = asRecord(configurationObject)
        const i = num(c.y)
        const j = num(c.x)
        // The direction is kept as written, as before: the game reads it as a string.
        const direction = str(c.direction) as eDirection | null
        if(i === null || j === null || direction === null){
            return null
        }
        return new EnemyData(i, j, direction, enemyType)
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
