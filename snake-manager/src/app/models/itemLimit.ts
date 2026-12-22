import { JsonObject, bool, hasKeys, isEditableExpression, isRecord, num, unknownKeys, withUnknownKeys } from '../utils';

const OWNED_KEYS = ['max', 'use_weight'];

/** How many items the game places on a map at most: none, as many as the fruit required, or a number. */
export type ItemLimitMode = 'none' | 'automatic' | 'maximum';

/**
 * `limit_item_quantity`. The game reads `n`, `true`, `false`, `{max: n | true | false}` (`n` may be an engine variable
 * or a calculation) and `{use_weight: true}`
 * (count each item's weight instead of 1; on its own it turns the automatic limit on). A value left as loaded is saved
 * in its original form; an edited one in the shortest form: `false`, `true`, `n`, or an object when it counts by weight
 * or holds keys the editor does not model. Not an ISnakeParams: `true` and `false` are values here, not "unset".
 */
export class ItemLimit {
    mode: ItemLimitMode = 'automatic';
    /** The maximum, read only in the `maximum` mode. */
    maximum = 10;
    /** An engine variable or a calculation as the maximum, in place of the number. */
    maximumKept: unknown = undefined;
    useWeight = false;
    extra: JsonObject = {};
    /** The value as loaded, saved unchanged while the editor shows the same limit. */
    private loaded: unknown = null;
    private loadedState: string | null = null;

    /** True when the value is one of the game's forms (a template use is not: the section keeps it raw). */
    static canRead(value: unknown): boolean {
        if(typeof value === 'number' || typeof value === 'boolean' || isEditableExpression(value)){
            return true;
        }
        if(!isRecord(value)){
            return false;
        }
        const max = value.max;
        const useWeight = value.use_weight;
        return (max === undefined || typeof max === 'number' || typeof max === 'boolean' || isEditableExpression(max))
            && (useWeight === undefined || typeof useWeight === 'boolean');
    }

    loadConfiguration(configurationObject: unknown): void {
        const value = configurationObject;
        // a calculation is an object too, but it is the maximum itself
        const options = isRecord(value) && !isEditableExpression(value) ? value : null;
        this.extra = unknownKeys(options, OWNED_KEYS);
        const max = options === null ? value : options.max;
        this.useWeight = bool(options?.use_weight) ?? false;
        const maximum = num(max);
        this.maximumKept = undefined;
        if(isEditableExpression(max)){
            this.mode = 'maximum';
            this.maximumKept = structuredClone(max);
        }else if(maximum !== null){
            this.mode = 'maximum';
            this.maximum = maximum;
        }else if(max === undefined){
            // `{use_weight: true}` turns the automatic limit on
            this.mode = this.useWeight ? 'automatic' : 'none';
        }else{
            this.mode = bool(max) === true ? 'automatic' : 'none';
        }
        this.loaded = ItemLimit.canRead(value) ? structuredClone(value) : null;
        this.loadedState = this.state();
    }

    getSnakeParams(): unknown {
        if(this.loaded !== null && this.state() === this.loadedState){
            return structuredClone(this.loaded);
        }
        const max = this.mode === 'maximum' ? structuredClone(this.maximumKept ?? this.maximum) : this.mode === 'automatic';
        const useWeight = this.useWeight && this.mode !== 'none';
        if(!useWeight && !hasKeys(this.extra)){
            return max;
        }
        const built: JsonObject = this.mode === 'automatic' && useWeight ? {} : { max };
        if(useWeight){
            built.use_weight = true;
        }
        return withUnknownKeys(built, this.extra);
    }

    /** What the editor shows, to tell an edited value from the loaded one. */
    private state(): string {
        return JSON.stringify([this.mode, this.mode === 'maximum' ? this.maximumKept ?? this.maximum : null, this.useWeight && this.mode !== 'none']);
    }
}
