import { ISnakeParams } from '../interfaces/snakeParams';
import { Quantity } from './quantity';
import { eEnemyType } from '../enums/eEnemyType';
import { EnemyCandidates } from './EnemyCandidates';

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

    chargeConfiguration(configurationObject: any): void {
        this.defineEnemyQuantities = false;
        this.normalEnemy =  null; 
        this.erraticEnemy= null;

        if(typeof configurationObject.quantities !== 'undefined' &&  configurationObject.quantities !== null){
            this.defineEnemyQuantities = true;
            if(typeof configurationObject.quantities.normal !== 'undefined' && configurationObject.quantities.normal !== null ){
                this.normalEnemy = new Quantity();
                this.normalEnemy.chargeConfiguration(configurationObject.quantities.normal);
            }
            if(typeof configurationObject.quantities.erratic !== 'undefined' && configurationObject.quantities.erratic !== null){
                this.erraticEnemy = new Quantity();
                this.erraticEnemy.chargeConfiguration(configurationObject.quantities.erratic);
            } 
        }
        if(typeof configurationObject.enemy_definitions !== 'undefined' &&  configurationObject.enemy_definitions !== null){


            if(Array.isArray(configurationObject.enemy_definitions.normal)){
                this.normalEnemyList = new EnemyCandidates(eEnemyType.normal)
                this.normalEnemyList.chargeConfiguration(configurationObject.enemy_definitions.normal)
            }
            if(Array.isArray(configurationObject.enemy_definitions.erratic)){
                this.erraticEnemyList = new EnemyCandidates(eEnemyType.erratic)
                this.erraticEnemyList.chargeConfiguration(configurationObject.enemy_definitions.erratic)
            }
        }
    }

    getSnakeParams(): object | null {
        const returnJson : any= {};
        const quantityReturnJson : any = {};
        const enemyDefinitionsJson : any = {};
        
      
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