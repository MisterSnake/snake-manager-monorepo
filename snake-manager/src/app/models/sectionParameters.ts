import { ISnakeParams } from '../interfaces/snakeParams';
import { JsonObject, asRecord, hasKeys, isSet, num, templatedKeys, unknownKeys, withTemplated, withUnknownKeys } from '../utils';
import { Dimensions } from './dimensions';
import { EnemyDefinitions } from './enemyDefinitions';
import { OnDieParameters } from './onDieParameters';
import { Quantity } from './quantity';

/** The keys a section reads at both levels: the adventure's global sections and each map's sections. */
export const SECTION_OWNED_KEYS: readonly string[] = ['game_speed', 'dimensions', 'fruit_required', 'simultaneous_fruits', 'on_die', 'enemy_details'];

/**
 * The parameters every section holds, global (`general_configurations.general|desktop|mobile`) or per map: the game
 * reads them from both, map device → map general → global device → global general. Each subclass adds its own keys
 * through `loadSection` / `saveSection` and lists every key it reads in `ownedKeys`.
 */
export abstract class SectionParameters implements ISnakeParams {
    gameSpeed: number | null = null;
    simultaneousFruit: Quantity | null = null;
    fruitRequired: Quantity | null = null;
    onDieParameters: OnDieParameters | null = null;
    dimensions: Dimensions | null = null;
    /** In a global section only its quantities are edited; enemy definitions are kept as loaded. */
    enemyDefinitions: EnemyDefinitions | null = null;
    extra: JsonObject = {};
    /** Owned keys holding a template use, saved unchanged and shown as set by a template. */
    templated: JsonObject = {};

    /** Every key this section reads or writes: the shared ones and its own. */
    protected abstract ownedKeys(): readonly string[];
    /** Reads the section's own keys. */
    protected abstract loadSection(c: JsonObject): void;
    /** Writes the section's own keys into the result. */
    protected abstract saveSection(param: JsonObject): void;

    /** The owned keys kept raw. A subclass may keep more than the template uses (see MapParameters). */
    protected loadTemplated(c: JsonObject): JsonObject {
        return templatedKeys(c, this.ownedKeys());
    }

    /** The raw keys to save on top of what the section built. */
    protected templatedToSave(): JsonObject {
        return this.templated;
    }

    /** Whether `dimensions` is read (a map with a wall grid takes its size from the grid). */
    protected readsDimensions(c: JsonObject): boolean {
        return isSet(c.dimensions);
    }

    loadConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject);
        this.extra = unknownKeys(c, this.ownedKeys());
        this.templated = this.loadTemplated(c);
        const gameSpeed = num(c.game_speed);
        if(gameSpeed !== null){
            this.gameSpeed = gameSpeed;
        }
        if(this.isReadable(c, 'simultaneous_fruits')){
            this.simultaneousFruit = new Quantity();
            this.simultaneousFruit.loadConfiguration(c.simultaneous_fruits);
        }
        if(this.isReadable(c, 'on_die')){
            this.onDieParameters = new OnDieParameters();
            this.onDieParameters.loadConfiguration(c.on_die);
        }
        if(this.readsDimensions(c) && this.isReadable(c, 'dimensions')){
            this.dimensions = new Dimensions();
            this.dimensions.loadConfiguration(c.dimensions);
        }
        if(this.isReadable(c, 'fruit_required')){
            this.fruitRequired = new Quantity();
            this.fruitRequired.loadConfiguration(c.fruit_required);
        }
        if(this.isReadable(c, 'enemy_details')){
            this.enemyDefinitions = new EnemyDefinitions();
            this.enemyDefinitions.loadConfiguration(c.enemy_details);
        }
        this.loadSection(c);
    }

    getSnakeParams(): JsonObject | null {
        const param: JsonObject = {};
        if(this.gameSpeed !== null){
            param.game_speed = this.gameSpeed;
        }
        const simultaneousFruit = this.simultaneousFruit?.getSnakeParams() ?? null;
        if(simultaneousFruit !== null){
            param.simultaneous_fruits = simultaneousFruit;
        }
        const fruitRequired = this.fruitRequired?.getSnakeParams() ?? null;
        if(fruitRequired !== null){
            param.fruit_required = fruitRequired;
        }
        if(this.dimensions !== null){
            param.dimensions = this.dimensions.getSnakeParams();
        }
        if(this.onDieParameters !== null){
            // an empty `on_die` has always been written as null
            param.on_die = this.onDieParameters.getSnakeParams();
        }
        const enemyDetails = this.enemyDefinitions?.getSnakeParams() ?? null;
        if(enemyDetails !== null){
            param.enemy_details = enemyDetails;
        }
        this.saveSection(param);
        const templated = this.templatedToSave();
        return hasKeys(param) || hasKeys(this.extra) || hasKeys(templated)
            ? withUnknownKeys(withTemplated(param, templated), this.extra)
            : null;
    }

    /** True when the key holds a template use the editor keeps unchanged (shown as set by a template). */
    isTemplated(key: string): boolean {
        return this.templated[key] !== undefined;
    }

    /** The template use behind the board dimensions (the whole value, or as saved when one size is templated), if any. */
    get dimensionsTemplate(): unknown {
        if(this.templated.dimensions !== undefined){
            return this.templated.dimensions;
        }
        return this.dimensions !== null && hasKeys(this.dimensions.templated) ? this.dimensions.getSnakeParams() : undefined;
    }

    /** True when the key is set and not kept raw. */
    private isReadable(c: JsonObject, key: string): boolean {
        return isSet(c[key]) && !this.isTemplated(key);
    }
}
