import { ISnakeParams } from '../interfaces/snakeParams';
import { FruitData } from './FruitData';



export class FruitList implements ISnakeParams {

    private _fruitList : FruitData[] = null
    set fruitList(value : FruitData[]) {
        this._fruitList = [...value]
    }

    get fruitList(): FruitData[]{
        return [...this._fruitList]
    }

    getSnakeParams(): number | object {
        let returnArray: any[] = []
        if(this._fruitList !== null){
            for(let fruitData of this._fruitList){
                let paramData = fruitData.getSnakeParams()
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
        for(var fruitConfig of configurationObject){
            let fruitData = new FruitData()
            fruitData.chargeConfiguration(fruitConfig)
            this._fruitList.push(fruitData)
        }
    }

}