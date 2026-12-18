import { ISnakeParams } from '../interfaces/snakeParams';
import { Quantity } from './quantity';
import { eEnemyType } from '../enums/eEnemyType';
import { EnemyCandidates } from './EnemyCandidates';
import { JsonObject, asRecord, hasKeys, isSet, unknownKeys, withUnknownKeys } from '../utils';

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
    private quantitiesExtra: JsonObject = {}
    private definitionsExtra: JsonObject = {}

    loadConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject);
        this.defineEnemyQuantities = false;
        this.normalEnemy =  null; 
        this.erraticEnemy= null;
        this.extra = unknownKeys(c, OWNED_KEYS);
        this.quantitiesExtra = unknownKeys(c.quantities, TYPE_KEYS);
        this.definitionsExtra = unknownKeys(c.enemy_definitions, TYPE_KEYS);

        if(isSet(c.quantities)){
            this.defineEnemyQuantities = true;
            const quantities = asRecord(c.quantities);
            if(isSet(quantities.normal)){
                this.normalEnemy = new Quantity();
                this.normalEnemy.loadConfiguration(quantities.normal);
            }
            if(isSet(quantities.erratic)){
                this.erraticEnemy = new Quantity();
                this.erraticEnemy.loadConfiguration(quantities.erratic);
            } 
        }
        const definitions = asRecord(c.enemy_definitions);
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

        if(this.defineEnemyQuantities){
            returnJson.quantities = withUnknownKeys(quantityReturnJson, this.quantitiesExtra);
        }
        if(this.defineEnemyCandidates || hasKeys(this.definitionsExtra)){
            returnJson.enemy_definitions = withUnknownKeys(enemyDefinitionsJson, this.definitionsExtra);
        }
        return hasKeys(returnJson) || hasKeys(this.extra) ? withUnknownKeys(returnJson, this.extra) : null;
    }
}