import { ISnakeParams } from '../interfaces/snakeParams';
import { FruitData } from './FruitData';
import { JsonObject } from '../utils';



export class FruitList implements ISnakeParams {

    private _fruitList : FruitData[] | null = null
    set fruitList(value : FruitData[]) {
        this._fruitList = [...value]
    }

    get fruitList(): FruitData[]{
        return [...(this._fruitList ?? [])]
    }

    getSnakeParams(): JsonObject[] | null {
        const returnArray: JsonObject[] = []
        if(this._fruitList !== null){
            for(const fruitData of this._fruitList){
                const paramData = fruitData.getSnakeParams()
                if(paramData !== null){
                    returnArray.push(paramData)
                }
            }
            return returnArray
        }
        return null
    }
    chargeConfiguration(configurationObject: unknown): void {
        this._fruitList = []
        if(!Array.isArray(configurationObject)){
            return
        }
        for(const fruitConfig of configurationObject){
            const fruitData = new FruitData()
            fruitData.chargeConfiguration(fruitConfig)
            this._fruitList.push(fruitData)
        }
    }

}