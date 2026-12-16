import { ISnakeParams } from '../interfaces/snakeParams';
import { EnemyData } from './EnemyData';
import { eEnemyType } from '../enums/eEnemyType';

export class EnemyCandidates implements ISnakeParams{

    enemyList : EnemyData[] = []
   
    constructor(private _enemyType: eEnemyType){

    }

    getSnakeParams(): object[] {
        const returnList: object[] = [] 
        for(const enemy of this.enemyList){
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
     
    chargeConfiguration(configurationObject: unknown): void {
        if(Array.isArray(configurationObject)){
            this.enemyList = []
            for(const enemyConfig of configurationObject){
                const enemy = EnemyData.fromConfiguration(enemyConfig, this._enemyType);
                if(enemy !== null){
                    this.enemyList.push(enemy)
                }
            }
        }
    }

}