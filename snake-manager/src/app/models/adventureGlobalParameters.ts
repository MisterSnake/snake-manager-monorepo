import { JsonObject, asRecord, hasKeys, isEditableExpression, num, templatedKeys, unknownKeys, withTemplated, withUnknownKeys } from '../utils'
import { GLOBAL_GENERATION_KEYS } from './generationSettings';
import { SECTION_OWNED_KEYS, SectionParameters } from './sectionParameters';

// Keys the game only reads from the global sections.
const GLOBAL_OWNED_KEYS = ['finish_game_when', 'difficulty', 'lives', ...GLOBAL_GENERATION_KEYS];
const FINISH_OWNED_KEYS = ['quantity_maps'];

/** A global section (`general_configurations.general|desktop|mobile`): the shared keys plus the game-only ones. */
export class AdventureGlobalParameters extends SectionParameters {

    enabled = true;
    winAt: number | null = null;
    difficulty: number | null = null;
    /** The game's lives; when unset the game derives them from the difficulty. */
    lives: number | null = null;
    private finishExtra: JsonObject = {};
    private finishTemplated: JsonObject = {};

    protected ownedKeys(): readonly string[] {
        return [...SECTION_OWNED_KEYS, ...GLOBAL_OWNED_KEYS];
    }

    protected loadSection(c: JsonObject): void {
        const finishWhen = this.isTemplated('finish_game_when') ? undefined : c.finish_game_when;
        this.finishExtra = unknownKeys(finishWhen, FINISH_OWNED_KEYS);
        this.finishTemplated = templatedKeys(finishWhen, FINISH_OWNED_KEYS);
        const winAt = num(asRecord(finishWhen).quantity_maps);
        if(winAt !== null){
            this.winAt = winAt;
        }
        const difficulty = num(c.difficulty);
        if(difficulty !== null){
            this.difficulty = difficulty;
        }
        const lives = num(c.lives);
        if(lives !== null){
            this.lives = lives;
        }
    }

    protected saveSection(param: JsonObject): void {
        const finishWhen: JsonObject = this.winAt === null ? {} : {quantity_maps: this.winAt};
        if(this.winAt !== null || hasKeys(this.finishExtra) || hasKeys(this.finishTemplated)){
            param.finish_game_when = withUnknownKeys(withTemplated(finishWhen, this.finishTemplated), this.finishExtra);
        }
        if(this.difficulty !== null){
            param.difficulty  = this.difficulty;
        }
        if(this.lives !== null){
            param.lives = this.lives;
        }
    }

    override clearKept(field: string): void {
        if(field === 'finish_game_when'){
            delete this.finishTemplated.quantity_maps;
            // a calculation in place of the whole object goes too
            if(isEditableExpression(this.templated.finish_game_when)){
                delete this.templated.finish_game_when;
            }
        }
        super.clearKept(field);
    }

    override getSnakeParams(): JsonObject | null {
        return this.enabled ? super.getSnakeParams() : null;
    }

    /** The template use behind "maps to complete" (the whole `finish_game_when` or its `quantity_maps`), if any. */
    get winAtTemplate(): unknown {
        return this.templated.finish_game_when ?? this.finishTemplated.quantity_maps;
    }
}
