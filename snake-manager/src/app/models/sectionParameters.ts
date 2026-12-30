import { ISnakeParams } from '../interfaces/snakeParams';
import { JsonObject, TEMPLATE_USE_KEYS, asRecord, hasKeys, isEditableExpression, isKeptValue, isRecord, isSet, num, templatedKeys, unknownKeys, withTemplated, withUnknownKeys } from '../utils';
import { MapEvent } from './action';
import { colorSource } from './colorFormula';
import { Dimensions } from './dimensions';
import { EnemyDefinitions } from './enemyDefinitions';
import { FailStrategyList, isFailStrategyValue } from './failStrategy';
import { GENERATION_KEYS, GenerationKey, SHARED_GENERATION_KEYS } from './generationSettings';
import { ItemLimit } from './itemLimit';
import { OnDieParameters } from './onDieParameters';
import { Quantity } from './quantity';
import { SectionGraphics } from './sectionGraphics';
import { TemplateLibrary } from './templateLibrary';
import { TemplateUse } from './templateUse';

/** The keys a section reads at both levels: the adventure's global sections and each map's sections. */
export const SECTION_OWNED_KEYS: readonly string[] = [
    'game_speed', 'dimensions', 'snake', 'fruit_required', 'simultaneous_fruits', 'limit_item_quantity', 'default_strategy_item_fail',
    'on_start', 'on_finish', 'on_die', 'enemy_details', 'define_templates', 'template', 'user_template', 'public_template', 'inner_template',
    ...SHARED_GENERATION_KEYS, 'base_color', 'background_base_color', 'appearance'
];

/**
 * The parameters every section holds, global (`general_configurations.general|desktop|mobile`) or per map: the game
 * reads them from both, map device → map general → global device → global general. Each subclass adds its own keys
 * through `loadSection` / `saveSection` and lists every key it reads in `ownedKeys`.
 */
export abstract class SectionParameters implements ISnakeParams {
    gameSpeed: number | null = null;
    simultaneousFruit: Quantity | null = null;
    fruitRequired: Quantity | null = null;
    /** `limit_item_quantity`; null when unset. */
    itemLimit: ItemLimit | null = null;
    /** `default_strategy_item_fail`: what the game tries when an item cannot be placed; null when unset. */
    failStrategies: FailStrategyList | null = null;
    /** The map events: when a map starts (`on_start`) and when it is cleared (`on_finish`). */
    onStart: MapEvent | null = null;
    onFinish: MapEvent | null = null;
    onDieParameters: OnDieParameters | null = null;
    dimensions: Dimensions | null = null;
    /** The snake's starting length (`snake.size`). */
    snakeSize: number | null = null;
    /** In a global section only its quantities are edited; enemy definitions are kept as loaded. */
    enemyDefinitions: EnemyDefinitions | null = null;
    /** `define_templates`: the templates defined in this section; null when it defines none. */
    templates: TemplateLibrary | null = null;
    /**
     * `template`: the section is based on a template (a map profile), and its own keys override the template's. Only a
     * `template` use naming its template is read; any other form is kept raw.
     */
    profile: TemplateUse | null = null;
    /** The map generation settings that are set, by their JSON key. */
    generation: Partial<Record<GenerationKey, number>> = {};
    /** `base_color` as loaded or picked (other keys kept; a channel may be a calculation); null when unset. */
    baseColor: JsonObject | null = null;
    /** `background_base_color`, held as `baseColor`, or the variable of the map's colour; null: the background takes its colour from the map's. */
    backgroundColor: JsonObject | string | null = null;
    /** `appearance`: the default graphics, the wall zones and the styles. */
    graphics = new SectionGraphics();
    extra: JsonObject = {};
    /** Owned keys holding a template use, saved unchanged and shown as set by a template. */
    templated: JsonObject = {};
    /** A template use held by `snake.size`, saved unchanged. */
    private snakeSizeTemplated: unknown = undefined;
    /**
     * The rest of a plain `snake` object (its keys other than `size`), as loaded. Saved unchanged where nothing else
     * builds the snake (see `keepsSnakeRest`).
     */
    private snakeRest: JsonObject | null = null;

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

    /**
     * True when the snake's keys other than `size` are saved as loaded; false when the subclass builds the snake
     * itself (a map with a board drawn in the editor).
     */
    protected keepsSnakeRest(): boolean {
        return true;
    }

    /** The template use the whole `snake` is replaced by, if any. */
    protected wholeSnakeTemplate(): unknown {
        return this.templated.snake;
    }

    /** Whether `dimensions` is read (a map with a wall grid takes its size from the grid). */
    protected readsDimensions(c: JsonObject): boolean {
        return isSet(c.dimensions);
    }

    loadConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject);
        this.extra = unknownKeys(c, this.ownedKeys());
        this.templated = this.loadTemplated(c);
        // these read a variable or a calculation themselves
        for(const key of ['fruit_required', 'simultaneous_fruits', 'limit_item_quantity']){
            if(isEditableExpression(this.templated[key])){
                delete this.templated[key];
            }
        }
        const gameSpeed = num(c.game_speed);
        if(gameSpeed !== null){
            this.gameSpeed = gameSpeed;
        }
        if(this.isReadable(c, 'simultaneous_fruits')){
            this.simultaneousFruit = new Quantity();
            this.simultaneousFruit.loadConfiguration(c.simultaneous_fruits);
        }
        this.onStart = this.loadEvent(c, 'on_start');
        this.onFinish = this.loadEvent(c, 'on_finish');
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
        if(this.isReadable(c, 'limit_item_quantity')){
            if(ItemLimit.canRead(c.limit_item_quantity)){
                this.itemLimit = new ItemLimit();
                this.itemLimit.loadConfiguration(c.limit_item_quantity);
            }else{
                // a template use inside it, or a value the game does not read: kept as it is
                this.templated.limit_item_quantity = structuredClone(c.limit_item_quantity);
            }
        }
        if(this.isReadable(c, 'default_strategy_item_fail')){
            if(isFailStrategyValue(c.default_strategy_item_fail)){
                this.failStrategies = FailStrategyList.from(c.default_strategy_item_fail);
            }else{
                this.templated.default_strategy_item_fail = structuredClone(c.default_strategy_item_fail);
            }
        }
        this.loadSnakeSize(c.snake);
        this.loadGeneration(c);
        this.graphics = new SectionGraphics();
        if(this.isReadable(c, 'appearance')){
            if(isRecord(c.appearance)){
                this.graphics = new SectionGraphics(c.appearance);
            }else{
                this.templated.appearance = structuredClone(c.appearance);
            }
        }
        if(isSet(c.define_templates)){
            this.templates = TemplateLibrary.from(c.define_templates);
        }
        const profileKeys = (['template', 'user_template', 'public_template', 'inner_template'] as const).filter(key => isSet(c[key]));
        const profile = profileKeys.length === 1 ? TemplateUse.fromConfiguration({ [profileKeys[0]]: c[profileKeys[0]] }) : null;
        if(profile !== null && profile.name !== null){
            this.profile = profile;
        }else{
            profileKeys.forEach(key => this.templated[key] = structuredClone(c[key]));
        }
        this.loadSection(c);
    }

    /** The generation settings the section owns; a value of another type is kept raw. */
    private loadGeneration(c: JsonObject): void {
        const owned = this.ownedKeys();
        for(const key of GENERATION_KEYS){
            if(owned.includes(key) && this.isReadable(c, key)){
                const value = num(c[key]);
                if(value !== null){
                    this.generation[key] = value;
                }else{
                    this.templated[key] = structuredClone(c[key]);
                }
            }
        }
        this.baseColor = this.loadColor(c, 'base_color') ?? this.baseColor;
        const background = c['background_base_color'];
        if(typeof background === 'string' && colorSource(background) === 'map'){
            // the map's colour as it is: a colour the author edits, not a kept value
            delete this.templated.background_base_color;
            this.backgroundColor = background;
        }else{
            this.backgroundColor = this.loadColor(c, 'background_base_color') ?? this.backgroundColor;
        }
    }

    /** A colour object; any other value is kept raw. */
    private loadColor(c: JsonObject, key: 'base_color' | 'background_base_color'): JsonObject | null {
        if(!this.isReadable(c, key)){
            return null;
        }
        const color = structuredClone(c[key]);
        if(isRecord(color)){
            return color;
        }
        this.templated[key] = color;
        return null;
    }

    /** Whether the section sets the background apart from the walls: its colour, its variation or both. */
    get separateBackground(): boolean {
        return this.backgroundColor !== null || this.generation.background_color_variation !== undefined
            || this.isTemplated('background_base_color') || this.isTemplated('background_color_variation');
    }

    /** An event object; any other value is kept raw. */
    private loadEvent(c: JsonObject, key: 'on_start' | 'on_finish'): MapEvent | null {
        if(!this.isReadable(c, key)){
            return null;
        }
        if(!isRecord(c[key])){
            this.templated[key] = structuredClone(c[key]);
            return null;
        }
        const event = new MapEvent();
        event.loadConfiguration(c[key]);
        return event;
    }

    /** Reads `snake.size` from a plain `snake` object; a snake replaced by a template is not read. */
    private loadSnakeSize(snake: unknown): void {
        if(!isRecord(snake) || TEMPLATE_USE_KEYS.some(key => key in snake)){
            return;
        }
        this.snakeRest = unknownKeys(snake, ['size']);
        if(isKeptValue(snake.size)){
            this.snakeSizeTemplated = structuredClone(snake.size);
        }else{
            this.snakeSize = num(snake.size);
        }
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
        if(this.itemLimit !== null){
            param.limit_item_quantity = this.itemLimit.getSnakeParams();
        }
        const failStrategies = this.failStrategies?.getSnakeParams() ?? null;
        if(failStrategies !== null){
            param.default_strategy_item_fail = failStrategies;
        }
        if(this.dimensions !== null){
            param.dimensions = this.dimensions.getSnakeParams();
        }
        const onStart = this.onStart?.getSnakeParams() ?? null;
        if(onStart !== null){
            param.on_start = onStart;
        }
        const onFinish = this.onFinish?.getSnakeParams() ?? null;
        if(onFinish !== null){
            param.on_finish = onFinish;
        }
        if(this.onDieParameters !== null){
            // an empty `on_die` has always been written as null
            param.on_die = this.onDieParameters.getSnakeParams();
        }
        const templates = this.templates?.getSnakeParams() ?? null;
        if(templates !== null){
            param.define_templates = templates;
        }
        if(this.profile !== null){
            Object.assign(param, this.profile.reference());
        }
        const enemyDetails = this.enemyDefinitions?.getSnakeParams() ?? null;
        if(enemyDetails !== null){
            param.enemy_details = enemyDetails;
        }
        Object.assign(param, this.generation);
        if(this.baseColor !== null){
            param.base_color = structuredClone(this.baseColor);
        }
        if(this.backgroundColor !== null){
            param.background_base_color = structuredClone(this.backgroundColor);
        }
        const appearance = this.graphics.getSnakeParams();
        if(appearance !== null){
            param.appearance = appearance;
        }
        this.saveSection(param);
        const result = withUnknownKeys(withTemplated(param, this.templatedToSave()), this.extra);
        this.saveSnakeSize(result);
        return hasKeys(result) ? result : null;
    }

    /**
     * Puts `size` into the saved `snake`: the one the subclass built, or the loaded one's other keys. A snake replaced
     * by a template is left as it is. A snake left with no keys is dropped.
     */
    private saveSnakeSize(result: JsonObject): void {
        const snake = result.snake ?? (this.keepsSnakeRest() ? this.snakeRest : null) ?? {};
        if(!isRecord(snake) || TEMPLATE_USE_KEYS.some(key => key in snake)){
            return;
        }
        const size = this.snakeSizeTemplated ?? this.snakeSize ?? undefined;
        const withSize: JsonObject = { ...unknownKeys(snake, ['size']), ...(size === undefined ? {} : { size: structuredClone(size) }) };
        if(hasKeys(withSize)){
            result.snake = withSize;
        }else{
            delete result.snake;
        }
    }

    /** Forgets the value kept raw behind a field: it is then not defined. */
    clearKept(field: string): void {
        delete this.templated[field];
        if(field === 'snake_size'){
            this.snakeSizeTemplated = undefined;
        }else if(field === 'dimensions'){
            this.dimensions = null;
        }
    }

    /** Sets a field to an engine variable or a calculation, in place of the number it held. */
    setKept(field: string, value: unknown): void {
        this.clearKept(field);
        if(field === 'snake_size'){
            this.snakeSizeTemplated = structuredClone(value);
            this.snakeSize = null;
        }else{
            this.templated[field] = structuredClone(value);
        }
    }

    /** True when the key holds a value the editor keeps unchanged (a template use or a calculation). */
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

    /** The template use behind the snake's size (the whole `snake` or its `size`), if any. */
    get snakeSizeTemplate(): unknown {
        return this.snakeSizeTemplated ?? this.wholeSnakeTemplate();
    }

    /** True when the key is set and not kept raw. */
    private isReadable(c: JsonObject, key: string): boolean {
        return isSet(c[key]) && !this.isTemplated(key);
    }
}
