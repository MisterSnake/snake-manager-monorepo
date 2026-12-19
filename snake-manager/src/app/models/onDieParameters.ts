import { ISnakeParams} from './../interfaces/snakeParams'
import { JsonObject, asRecord, bool, hasKeys, isTemplateUse, templatedKeys, unknownKeys, withTemplated, withUnknownKeys } from '../utils'
import { ActionList, isActionListValue } from './action';

const OWNED_KEYS = ['reset_required_items_quantity', 'reset_item_list', 'set_conditions'];

export class OnDieParameters implements ISnakeParams{

    
    resetRequiredItemsQuantity: boolean | null =  null;
    resetItemList: boolean | null = null;
    extra: JsonObject = {};
    /** Owned keys holding a template use (or, for `set_conditions`, a value the game does not read), saved unchanged. */
    templated: JsonObject = {};
    /** The actions run when a life is lost (`set_conditions`); null when there are none. */
    actions: ActionList | null = null;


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
        this.actions = null;
        if(c.set_conditions !== undefined && !isTemplateUse(c.set_conditions)){
            if(isActionListValue(c.set_conditions)){
                this.actions = ActionList.from(c.set_conditions);
            }else{
                this.templated.set_conditions = structuredClone(c.set_conditions);
            }
        }
    }

    /** True when it holds something besides the two options: actions or values the editor keeps unchanged. */
    get holdsMore(): boolean {
        return hasKeys(this.extra) || hasKeys(this.templated) || (this.actions?.getSnakeParams() ?? null) !== null;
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
        const actions = this.actions?.getSnakeParams() ?? null;
        if(actions !== null){
            params.set_conditions = actions;
            hasParameters = true;
        }
        return  hasParameters || hasKeys(this.extra) || hasKeys(this.templated)
            ? withUnknownKeys(withTemplated(params, this.templated), this.extra)
            : null;
    }


}