import { ISnakeParams } from '../interfaces/snakeParams';
import { FruitData } from './FruitData';
import { JsonObject, isRecord } from '../utils';



export class FruitList implements ISnakeParams {

    private _fruitList : FruitData[] | null = null
    /** Saved as `{t_random_order: [...]}`: the game shuffles the list every time the map starts. */
    shuffle = false

    /** True for `{t_random_order: [...]}` with no other key, which the editor reads as a shuffled list. */
    static isShuffled(value: unknown): boolean {
        return isRecord(value) && Object.keys(value).length === 1 && Array.isArray(value.t_random_order)
    }
    set fruitList(value : FruitData[]) {
        this._fruitList = [...value]
    }

    get fruitList(): FruitData[]{
        return [...(this._fruitList ?? [])]
    }

    getSnakeParams(): JsonObject[] | JsonObject | null {
        const returnArray: JsonObject[] = []
        if(this._fruitList !== null){
            for(const fruitData of this._fruitList){
                const paramData = fruitData.getSnakeParams()
                if(paramData !== null){
                    returnArray.push(paramData)
                }
            }
            return this.shuffle ? { t_random_order: returnArray } : returnArray
        }
        return null
    }
    loadConfiguration(configurationObject: unknown): void {
        this._fruitList = []
        this.shuffle = FruitList.isShuffled(configurationObject)
        const items = isRecord(configurationObject) ? configurationObject.t_random_order : configurationObject
        if(!Array.isArray(items)){
            return
        }
        for(const fruitConfig of items){
            const fruitData = new FruitData()
            fruitData.loadConfiguration(fruitConfig)
            this._fruitList.push(fruitData)
        }
    }

}