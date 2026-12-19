import { ISnakeParams } from '../interfaces/snakeParams';
import { EnemyData } from './EnemyData';
import { eEnemyType } from '../enums/eEnemyType';

export class EnemyCandidates implements ISnakeParams{

    enemyList : EnemyData[] = []
    /** Entries whose position comes from a template: not on the board, saved unchanged after the placed enemies. */
    templatedEntries: unknown[] = []

    constructor(private _enemyType: eEnemyType){

    }

    getSnakeParams(): unknown[] {
        const returnList: unknown[] = []
        for(const enemy of this.enemyList){
            returnList.push({ ...enemy.getSnakeParams(), difficulty_use: true })
        }
        return [...returnList, ...structuredClone(this.templatedEntries)];
    }

    loadConfiguration(configurationObject: unknown): void {
        if(Array.isArray(configurationObject)){
            this.enemyList = []
            this.templatedEntries = []
            for(const enemyConfig of configurationObject){
                if(EnemyData.isTemplated(enemyConfig)){
                    this.templatedEntries.push(structuredClone(enemyConfig))
                    continue
                }
                const enemy = EnemyData.fromConfiguration(enemyConfig, this._enemyType);
                if(enemy !== null){
                    this.enemyList.push(enemy)
                }
            }
        }
    }

}
