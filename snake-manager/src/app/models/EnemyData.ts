import { Coordinates } from './coordinates';
import { eDirection } from '../enums/eDirection';
import { eEnemyType } from '../enums/eEnemyType';
import { JsonObject, asRecord, isKeptValue, isTemplateUse, num, str, templatedKeys, unknownKeys, withTemplated, withUnknownKeys } from '../utils';

// `difficulty_use` is written by EnemyCandidates.
const OWNED_KEYS = ['x', 'y', 'direction', 'difficulty_use'];

/** An enemy placed on the board. Every field is required: an incomplete enemy is never built. */
export class EnemyData {

    coordinates: Coordinates
    enemyType: eEnemyType
    extra: JsonObject = {}
    /** `direction` holding a template use, saved unchanged until another direction is chosen. */
    templated: JsonObject = {}
    private _direction: eDirection

    /** A templated direction reads as up. */
    get direction(): eDirection {
        return this._direction
    }

    set direction(value: eDirection) {
        // choosing another direction replaces the template; showing the same one (selecting the enemy) keeps it
        if(value !== this._direction){
            delete this.templated.direction
        }
        this._direction = value
    }

    constructor(i: number, j: number, direction: eDirection, enemyType: eEnemyType){
        this._direction = direction
        this.coordinates = new Coordinates(i,j)
        this.enemyType = enemyType
    }

    /**
     * True when the enemy cannot be placed on the board because the entry, or its position, is a template use: its
     * list keeps it raw.
     */
    static isTemplated(configurationObject: unknown): boolean {
        const c = asRecord(configurationObject)
        return isTemplateUse(configurationObject) || isKeptValue(c.x) || isKeptValue(c.y)
    }

    /** The enemy described by the game JSON, or null when its position or direction is missing. */
    static fromConfiguration(configurationObject: unknown, enemyType: eEnemyType): EnemyData | null {
        const c = asRecord(configurationObject)
        const i = num(c.y)
        const j = num(c.x)
        const templated = templatedKeys(configurationObject, ['direction'])
        // The direction is kept as written, as before: the game reads it as a string.
        const direction = templated.direction === undefined ? str(c.direction) as eDirection | null : eDirection.up
        if(i === null || j === null || direction === null){
            return null
        }
        return Object.assign(new EnemyData(i, j, direction, enemyType), { extra: unknownKeys(configurationObject, OWNED_KEYS), templated })
    }

    clone(): EnemyData {
        const copy = new EnemyData(this.coordinates.i, this.coordinates.j, this.direction, this.enemyType)
        copy.extra = structuredClone(this.extra)
        copy.templated = structuredClone(this.templated)
        return copy
    }

    getSnakeParams(): JsonObject {
        return withUnknownKeys(withTemplated({
            x: this.coordinates.j,
            y: this.coordinates.i,
            direction: this.direction.toString()
        }, this.templated), this.extra)
    }
}
