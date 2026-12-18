import { JsonObject, isSet, templatedKeys } from '../utils'
import { SECTION_OWNED_KEYS, SectionParameters } from './sectionParameters';
import { WallParameters } from './wallsParameters';

// Keys read only per map, because they depend on the map's walls (WallParameters reads them).
const BOARD_KEYS = ['walls', 'snake', 'fruit_list'];

/** A map section (`general`, `desktop` or `mobile` of a map): the shared keys plus the board. */
export class MapParameters extends SectionParameters {

    walls: WallParameters | null = null;

    protected ownedKeys(): readonly string[] {
        return [...SECTION_OWNED_KEYS, ...BOARD_KEYS];
    }

    /**
     * Besides the template uses: without a `walls` grid (no walls, or a template use) the board cannot be drawn, so
     * `walls`, `snake` and `fruit_list` are kept raw as well. WallParameters handles template uses next to a grid.
     */
    protected override loadTemplated(c: JsonObject): JsonObject {
        const boardIsGrid = Array.isArray(c.walls);
        return {
            ...templatedKeys(c, this.ownedKeys().filter(key => !BOARD_KEYS.includes(key))),
            ...(boardIsGrid ? {} : structuredClone(Object.fromEntries(BOARD_KEYS.filter(key => isSet(c[key])).map(key => [key, c[key]]))))
        };
    }

    /** A board created in the editor replaces the board keys that were kept raw. */
    protected override templatedToSave(): JsonObject {
        return this.walls === null ? this.templated
            : Object.fromEntries(Object.entries(this.templated).filter(([key]) => !BOARD_KEYS.includes(key)));
    }

    /** A map with a wall grid takes its size from the grid. */
    protected override readsDimensions(c: JsonObject): boolean {
        return !Array.isArray(c.walls) && isSet(c.dimensions);
    }

    protected loadSection(c: JsonObject): void {
        if(Array.isArray(c.walls)){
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
