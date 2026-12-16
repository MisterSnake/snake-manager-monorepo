import { ISnakeParams} from './../interfaces/snakeParams'
import { JsonObject, asRecord, bool } from '../utils'

export class OnDieParameters implements ISnakeParams{

    
    resetRequiredItemsQuantity: boolean | null =  null;
    resetItemList: boolean | null = null;
    

    chargeConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject);
        const resetRequiredItemsQuantity = bool(c.reset_required_items_quantity);
        if(resetRequiredItemsQuantity !== null){
            this.resetRequiredItemsQuantity = resetRequiredItemsQuantity;
        }
        const resetItemList = bool(c.reset_item_list);
        if(resetItemList !== null){
            this.resetItemList = resetItemList;
        }
    }
    
    getSnakeParams(): object | null {
        const params: JsonObject = {};
        let hasParameters = false;
        if(this.resetRequiredItemsQuantity !== null){
            params.reset_required_items_quantity = this.resetRequiredItemsQuantity;
            hasParameters = true;
        }
        if(this.resetItemList !== null){
            params.reset_item_list = this.resetItemList;
            hasParameters = true;
        }
        return  hasParameters? params: null;
    }


}