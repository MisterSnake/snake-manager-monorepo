import { ISnakeParams } from '../interfaces/snakeParams';
import { EnemyData } from './EnemyData';
import { eEnemyType } from '../enums/eEnemyType';

export class EnemyCandidates implements ISnakeParams{

    enemyList : EnemyData[] = []
   
    constructor(private _enemyType: eEnemyType){

    }

    getSnakeParams(): number | object {
        let returnList = [] 
        for(let enemy of this.enemyList){
            returnList.push(
                {
                    x: enemy.coordinates.j
                    ,y: enemy.coordinates.i
                    ,direction: enemy.direction.toString()
                    ,difficulty_use: true
                }
            )
        }
        return returnList;
    }
     
    chargeConfiguration(configurationObject: any): void {
        if(Array.isArray(configurationObject)){
            this.enemyList = []
            for(let enemyConfig of configurationObject){
                let enemy = new EnemyData();
                enemy.chargeConfiguration(enemyConfig)
                enemy.enemyType = this._enemyType
                if(enemy.IsOk){
                    this.enemyList.push(enemy)
                }
            }
        }
    }

}