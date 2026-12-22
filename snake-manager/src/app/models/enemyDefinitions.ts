import { ISnakeParams } from '../interfaces/snakeParams';
import { Quantity } from './quantity';
import { eEnemyType } from '../enums/eEnemyType';
import { EnemyCandidates } from './EnemyCandidates';
import { JsonObject, asRecord, hasKeys, isSet, isTemplateUse, templatedKeys, unknownKeys, withTemplated, withUnknownKeys } from '../utils';

const OWNED_KEYS = ['quantities', 'enemy_definitions'];
// Both `quantities` and `enemy_definitions` have one key per enemy type.
const TYPE_KEYS = ['normal', 'erratic'];

export class EnemyDefinitions implements ISnakeParams {

    get normalEnemyCandidatesQuantities(): number{
        return this.normalEnemyList === null ? 0 : this.normalEnemyList.enemyList.length;
    }

    get erraticEnemyCandidatesQuantities(): number{
        return this.erraticEnemyList === null ? 0 : this.erraticEnemyList.enemyList.length;
    }


    defineEnemyQuantities  = false;
    get defineEnemyCandidates() : boolean {
        return this.normalEnemyList !== null || this.erraticEnemyList !==  null
    }
    normalEnemy : Quantity | null =  null;
    erraticEnemy: Quantity | null = null;
    normalEnemyList : EnemyCandidates | null = null
    erraticEnemyList : EnemyCandidates | null = null
    extra: JsonObject = {}
    /** `quantities` or `enemy_definitions` holding a template use, saved unchanged. */
    templated: JsonObject = {}
    /** A quantity per type holding a template use (a variable or a calculation is read by the quantity). */
    quantitiesTemplated: JsonObject = {}
    /** A list of enemies per type that is a template use. */
    definitionsTemplated: JsonObject = {}
    private quantitiesExtra: JsonObject = {}
    private definitionsExtra: JsonObject = {}

    loadConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject);
        this.defineEnemyQuantities = false;
        this.normalEnemy =  null;
        this.erraticEnemy= null;
        this.extra = unknownKeys(c, OWNED_KEYS);
        this.templated = templatedKeys(c, OWNED_KEYS);
        const quantities = this.templated.quantities === undefined ? c.quantities : undefined;
        const definitions = asRecord(this.templated.enemy_definitions === undefined ? c.enemy_definitions : undefined);
        this.quantitiesExtra = unknownKeys(quantities, TYPE_KEYS);
        this.quantitiesTemplated = templatedKeys(quantities, TYPE_KEYS, isTemplateUse);
        this.definitionsExtra = unknownKeys(definitions, TYPE_KEYS);
        this.definitionsTemplated = templatedKeys(definitions, TYPE_KEYS);

        if(isSet(quantities)){
            this.defineEnemyQuantities = true;
            const quantityRecord = asRecord(quantities);
            if(isSet(quantityRecord.normal) && this.quantitiesTemplated.normal === undefined){
                this.normalEnemy = new Quantity();
                this.normalEnemy.loadConfiguration(quantityRecord.normal);
            }
            if(isSet(quantityRecord.erratic) && this.quantitiesTemplated.erratic === undefined){
                this.erraticEnemy = new Quantity();
                this.erraticEnemy.loadConfiguration(quantityRecord.erratic);
            }
        }
        if(Array.isArray(definitions.normal)){
            this.normalEnemyList = new EnemyCandidates(eEnemyType.normal)
            this.normalEnemyList.loadConfiguration(definitions.normal)
        }
        if(Array.isArray(definitions.erratic)){
            this.erraticEnemyList = new EnemyCandidates(eEnemyType.erratic)
            this.erraticEnemyList.loadConfiguration(definitions.erratic)
        }
    }

    getSnakeParams(): object | null {
        const returnJson : JsonObject = {};
        const quantityReturnJson : JsonObject = {};
        const enemyDefinitionsJson : JsonObject = {};


        if(this.normalEnemy  !== null){
            const param = this.normalEnemy.getSnakeParams();
            if(param !== null){
                quantityReturnJson.normal = param;

            }
        }
        if(this.erraticEnemy  !== null){
            const param = this.erraticEnemy.getSnakeParams();
            if(param !== null){
                quantityReturnJson.erratic = param;

            }
        }
        if(this.normalEnemyList !== null){
            enemyDefinitionsJson.normal = this.normalEnemyList.getSnakeParams()
        }
        if(this.erraticEnemyList !== null){
            enemyDefinitionsJson.erratic = this.erraticEnemyList.getSnakeParams()
        }

        if(this.defineEnemyQuantities || hasKeys(this.quantitiesTemplated)){
            returnJson.quantities = withUnknownKeys(withTemplated(quantityReturnJson, this.quantitiesTemplated), this.quantitiesExtra);
        }
        if(this.defineEnemyCandidates || hasKeys(this.definitionsExtra) || hasKeys(this.definitionsTemplated)){
            returnJson.enemy_definitions = withUnknownKeys(withTemplated(enemyDefinitionsJson, this.definitionsTemplated), this.definitionsExtra);
        }
        const built = withTemplated(returnJson, this.templated);
        return hasKeys(built) || hasKeys(this.extra) ? withUnknownKeys(built, this.extra) : null;
    }
}
