import { ISnakeParams} from './../interfaces/snakeParams'

export class OnDieParameters implements ISnakeParams{

    
    resetRequiredItemsQuantity: boolean | null =  null;
    resetItemList: boolean | null = null;
    

    chargeConfiguration(configurationObject: any): void {
        if(typeof configurationObject.reset_required_items_quantity === 'boolean'){
            this.resetRequiredItemsQuantity = configurationObject.reset_required_items_quantity;
        }
        if(typeof configurationObject.reset_item_list === 'boolean'){
            this.resetItemList = configurationObject.reset_item_list;
        }
    }
    
    getSnakeParams(): object | null {
        const params: any = {};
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