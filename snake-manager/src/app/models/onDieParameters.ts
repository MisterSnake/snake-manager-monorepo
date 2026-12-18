import { ISnakeParams} from './../interfaces/snakeParams'
import { JsonObject, asRecord, bool, hasKeys, templatedKeys, unknownKeys, withTemplated, withUnknownKeys } from '../utils'

const OWNED_KEYS = ['reset_required_items_quantity', 'reset_item_list'];

export class OnDieParameters implements ISnakeParams{

    
    resetRequiredItemsQuantity: boolean | null =  null;
    resetItemList: boolean | null = null;
    extra: JsonObject = {};
    /** Owned keys holding a template use, saved unchanged. */
    templated: JsonObject = {};


    loadConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject);
        this.extra = unknownKeys(configurationObject, OWNED_KEYS);
        this.templated = templatedKeys(configurationObject, OWNED_KEYS);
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
        return  hasParameters || hasKeys(this.extra) || hasKeys(this.templated)
            ? withUnknownKeys(withTemplated(params, this.templated), this.extra)
            : null;
    }


}