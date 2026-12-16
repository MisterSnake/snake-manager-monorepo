import { ISnakeParams } from '../interfaces/snakeParams';
import { Quantity } from './quantity';
import { eEnemyType } from '../enums/eEnemyType';
import { EnemyCandidates } from './EnemyCandidates';
import { JsonObject, asRecord, isSet } from '../utils';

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

    chargeConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject);
        this.defineEnemyQuantities = false;
        this.normalEnemy =  null; 
        this.erraticEnemy= null;

        if(isSet(c.quantities)){
            this.defineEnemyQuantities = true;
            const quantities = asRecord(c.quantities);
            if(isSet(quantities.normal)){
                this.normalEnemy = new Quantity();
                this.normalEnemy.chargeConfiguration(quantities.normal);
            }
            if(isSet(quantities.erratic)){
                this.erraticEnemy = new Quantity();
                this.erraticEnemy.chargeConfiguration(quantities.erratic);
            } 
        }
        const definitions = asRecord(c.enemy_definitions);
        if(Array.isArray(definitions.normal)){
            this.normalEnemyList = new EnemyCandidates(eEnemyType.normal)
            this.normalEnemyList.chargeConfiguration(definitions.normal)
        }
        if(Array.isArray(definitions.erratic)){
            this.erraticEnemyList = new EnemyCandidates(eEnemyType.erratic)
            this.erraticEnemyList.chargeConfiguration(definitions.erratic)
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
            returnJson.quantities = quantityReturnJson;
        }
        if(this.defineEnemyCandidates){
            returnJson.enemy_definitions = enemyDefinitionsJson;
        }
        return this.defineEnemyQuantities ||  this.defineEnemyCandidates ? returnJson: null;
    }
}