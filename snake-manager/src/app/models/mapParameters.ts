import { JsonObject, isSet, isTemplateUse, templatedKeys } from '../utils'
import { MAP_GENERATION_KEYS } from './generationSettings';
import { SECTION_OWNED_KEYS, SectionParameters } from './sectionParameters';
import { WallParameters } from './wallsParameters';

// Keys read only per map, because they depend on the map's walls (WallParameters reads them).
const BOARD_KEYS = ['walls', 'snake', 'fruit_list'];

/** A map section (`general`, `desktop` or `mobile` of a map): the shared keys plus the board. */
export class MapParameters extends SectionParameters {

    walls: WallParameters | null = null;
    /** True when the loaded section had a `walls` grid (the board built its snake). */
    private loadedWithGrid = false;

    protected ownedKeys(): readonly string[] {
        return [...SECTION_OWNED_KEYS, ...MAP_GENERATION_KEYS, ...BOARD_KEYS];
    }

    /**
     * Besides the template uses: without a `walls` grid (no walls, or a template use) the board cannot be drawn, so
     * `walls` and `fruit_list` are kept raw as well, and so is a templated `snake` (the section keeps a plain snake's
     * head and tail, see `keepsSnakeRest`). WallParameters handles template uses next to a grid.
     */
    protected override loadTemplated(c: JsonObject): JsonObject {
        const boardIsGrid = Array.isArray(c.walls);
        const rawBoardKeys = BOARD_KEYS.filter(key => isSet(c[key]) && (key !== 'snake' || isTemplateUse(c[key])));
        return {
            ...templatedKeys(c, this.ownedKeys().filter(key => !BOARD_KEYS.includes(key))),
            ...(boardIsGrid ? {} : structuredClone(Object.fromEntries(rawBoardKeys.map(key => [key, c[key]]))))
        };
    }

    /** A board created in the editor replaces the board keys that were kept raw. */
    protected override templatedToSave(): JsonObject {
        return this.walls === null ? this.templated
            : Object.fromEntries(Object.entries(this.templated).filter(([key]) => !BOARD_KEYS.includes(key)));
    }

    /**
     * Without a board the snake's head and tail are kept as loaded; with one, the board builds the snake, and a board
     * the author removed takes them with it.
     */
    protected override keepsSnakeRest(): boolean {
        return this.walls === null && !this.loadedWithGrid;
    }

    protected override wholeSnakeTemplate(): unknown {
        if(this.walls === null){
            return this.templated.snake;
        }
        const snake = this.walls.templatedSnake;
        return isTemplateUse(snake) ? snake : undefined;
    }

    /** A map with a wall grid takes its size from the grid. */
    protected override readsDimensions(c: JsonObject): boolean {
        return !Array.isArray(c.walls) && isSet(c.dimensions);
    }

    protected loadSection(c: JsonObject): void {
        this.loadedWithGrid = Array.isArray(c.walls);
        if(this.loadedWithGrid){
            // the walls, the snake and the fruit list are all keys of the map itself
            this.walls = new WallParameters();
            this.walls.loadConfiguration(c);
        }
    }

    protected saveSection(param: JsonObject): void {
        if(this.walls === null){
            return;
        }
        // the grid sets the size
        delete param.dimensions;
        const boardResult = this.walls.getSnakeParams();
        if(boardResult.walls !== null){
            param.walls = boardResult.walls;
        }
        if(boardResult.snake !== null){
            param.snake = boardResult.snake;
        }
        if(boardResult.fruit_list !== null){
            param.fruit_list = boardResult.fruit_list
        }
    }
}
