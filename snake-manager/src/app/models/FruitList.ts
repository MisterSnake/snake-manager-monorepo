import { ISnakeParams } from '../interfaces/snakeParams';
import { FruitData } from './FruitData';



export class FruitList implements ISnakeParams {

    private _fruitList : FruitData[] | null = null
    set fruitList(value : FruitData[]) {
        this._fruitList = [...value]
    }

    get fruitList(): FruitData[]{
        return [...(this._fruitList ?? [])]
    }

    getSnakeParams(): object[] | null {
        const returnArray: object[] = []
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
    chargeConfiguration(configurationObject: any): void {
        this._fruitList = []
        for(const fruitConfig of configurationObject){
            const fruitData = new FruitData()
            fruitData.chargeConfiguration(fruitConfig)
            this._fruitList.push(fruitData)
        }
    }

}