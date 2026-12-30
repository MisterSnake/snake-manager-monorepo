import { JsonObject, asRecord, hasKeys, isRecord, isSet, isTemplateUse, unknownKeys } from '../utils';
import { DefaultGraphicSettings, defaultGraphicSettings } from './defaultGraphic';
import { GraphicStyles } from './graphicStyles';
import { GraphicKind } from './templateLibrary';
import { TemplateUse, editableUse } from './templateUse';

/** What a graphic is chosen for: the look of an element, or an effect. */
export type GraphicRole = 'head' | 'body' | 'entity' | 'on_eat' | 'on_player_crash';
/** The elements of `graphic_defaults`, by their JSON key. */
export type GraphicEntity = 'snake' | 'item' | 'normal_enemy' | 'erratic_enemy' | 'walls';

const ENTITY_ROLES: Readonly<Record<GraphicEntity, readonly GraphicRole[]>> = {
    snake: ['head', 'body'],
    item: ['entity', 'on_eat'],
    normal_enemy: ['entity', 'on_player_crash'],
    erratic_enemy: ['entity', 'on_player_crash'],
    walls: ['entity', 'on_player_crash']
};
const ENTITIES = Object.keys(ENTITY_ROLES) as GraphicEntity[];
const ITEM_ROLES = ENTITY_ROLES.item;

/** A place of `graphic_defaults` the author chooses a graphic for. */
export interface GraphicPlace {
    entity: GraphicEntity;
    role: GraphicRole;
    /** The type of the templates it takes. */
    kind: GraphicKind;
    label: string;
}

/** The default graphics of a section, in the order shown. */
export const ELEMENT_PLACES: readonly GraphicPlace[] = [
    { entity: 'snake', role: 'head', kind: 'graphic_snake_head', label: 'Snake head' },
    { entity: 'snake', role: 'body', kind: 'graphic_snake_body', label: 'Snake body' },
    { entity: 'item', role: 'entity', kind: 'graphic_item', label: 'Item' },
    { entity: 'normal_enemy', role: 'entity', kind: 'graphic_enemy', label: 'Normal enemy' },
    { entity: 'erratic_enemy', role: 'entity', kind: 'graphic_enemy', label: 'Erratic enemy' },
    { entity: 'walls', role: 'entity', kind: 'graphic_wall', label: 'All the walls' }
];
export const EFFECT_PLACES: readonly GraphicPlace[] = [
    { entity: 'item', role: 'on_eat', kind: 'graphic_effect', label: 'When an item is eaten' },
    { entity: 'walls', role: 'on_player_crash', kind: 'graphic_effect', label: 'Crash into a wall' },
    { entity: 'normal_enemy', role: 'on_player_crash', kind: 'graphic_effect', label: 'Crash into a normal enemy' },
    { entity: 'erratic_enemy', role: 'on_player_crash', kind: 'graphic_effect', label: 'Crash into an erratic enemy' }
];

/** The roles of an element's look: they can have the game's own graphic with settings; an effect cannot. */
const LOOK_ROLES: readonly string[] = ['head', 'body', 'entity'];

/** True when the value is a graphic by itself, not an object with one per role. */
function isGraphicItself(value: unknown): boolean {
    return !isRecord(value) || isTemplateUse(value) || 'animation' in value || 'default_graphic' in value;
}

/**
 * The graphic of one place: a use of a graphic template or the settings of the game's own graphic (both edited in place),
 * a value kept as loaded (a name, a definition, a use the editor cannot read), or nothing.
 */
export class GraphicSlot {
    use: TemplateUse | null = null;
    settings: DefaultGraphicSettings | null = null;
    kept: unknown = undefined;

    /** `effect`: the place of an effect, where the game's own graphic cannot be chosen. */
    static from(value: unknown, effect = false): GraphicSlot {
        const slot = new GraphicSlot();
        const use = editableUse(value);
        const settings = effect ? null : defaultGraphicSettings(value);
        // keys next to the template would change the graphic itself
        if (use !== null && !hasKeys(use.overrides)) {
            slot.use = use;
        } else if (settings !== null) {
            slot.settings = new DefaultGraphicSettings(settings);
        } else if (isSet(value)) {
            slot.kept = structuredClone(value);
        }
        return slot;
    }

    get isSet(): boolean {
        return this.use !== null || this.settings !== null || this.kept !== undefined;
    }

    choose(use: TemplateUse): void {
        this.clear();
        this.use = use;
    }

    /** Chooses the game's own graphic, which then comes before an inherited one. */
    chooseDefault(settings = new DefaultGraphicSettings()): void {
        this.clear();
        this.settings = settings;
    }

    clear(): void {
        this.use = null;
        this.settings = null;
        this.kept = undefined;
    }

    /** What it holds now, apart from later edits. */
    copy(): GraphicSlot {
        const copy = new GraphicSlot();
        copy.restore(this);
        return copy;
    }

    /** Holds again what a copy has. */
    restore({ use, settings, kept }: GraphicSlot): void {
        this.use = use === null ? null : TemplateUse.fromConfiguration(use.getSnakeParams());
        this.settings = settings?.copy() ?? null;
        this.kept = structuredClone(kept);
    }

    /** The saved value; undefined when nothing is chosen. */
    getSnakeParams(): unknown {
        return (this.use ?? this.settings)?.getSnakeParams() ?? structuredClone(this.kept);
    }
}

/**
 * The graphics of one element, a slot per role: an entry of `graphic_defaults`, or an item's own `graphic`. The short
 * form (the graphic alone, for `entity`) is read, and saved as loaded until the author changes something.
 */
export class EntityGraphics {
    readonly slots: Partial<Record<GraphicRole, GraphicSlot>> = {};
    /** The other keys of the role form. */
    extra: JsonObject = {};
    /** The values it was read from, by key, and what they were read as. */
    private loaded: JsonObject = {};
    private snapshot = '';

    /** Reads the value of each key, a later one over an earlier one (`item` and its alias `fruit`). */
    static from(roles: readonly GraphicRole[], values: JsonObject): EntityGraphics {
        const graphics = new EntityGraphics();
        roles.forEach(role => { graphics.slots[role] = new GraphicSlot(); });
        for (const value of Object.values(values)) {
            if (isRecord(value) && !isGraphicItself(value)) {
                roles.filter(role => isSet(value[role])).forEach(role => { graphics.slots[role] = GraphicSlot.from(value[role], !LOOK_ROLES.includes(role)); });
                Object.assign(graphics.extra, unknownKeys(value, roles));
            } else if (isSet(value)) {
                (roles.includes('entity') ? ['entity' as const] : roles).forEach(role => { graphics.slots[role] = GraphicSlot.from(value); });
            }
        }
        graphics.loaded = structuredClone(values);
        graphics.snapshot = JSON.stringify(graphics.build());
        return graphics;
    }

    static ofItem(graphic: unknown): EntityGraphics {
        return EntityGraphics.from(ITEM_ROLES, graphic === undefined ? {} : { graphic });
    }

    slot(role: GraphicRole): GraphicSlot {
        return this.slots[role] ??= new GraphicSlot();
    }

    /** Loaded in the short form, so a role has no place of its own in the saved value until something changes. */
    get short(): boolean {
        return JSON.stringify(this.build()) === this.snapshot
            && Object.values(this.loaded).some(isGraphicItself);
    }

    /** What it holds, in the role form. */
    private build(): JsonObject {
        const result: JsonObject = {};
        for (const [role, slot] of Object.entries(this.slots)) {
            if (slot.isSet) {
                result[role] = slot.getSnakeParams();
            }
        }
        return { ...result, ...structuredClone(this.extra) };
    }

    /** The entries to save, by key: as loaded while nothing changed, else one under `key`; none when it holds nothing. */
    entries(key: string): JsonObject {
        const built = this.build();
        if (JSON.stringify(built) === this.snapshot) {
            return structuredClone(this.loaded);
        }
        return hasKeys(built) ? { [key]: built } : {};
    }

    clone(key: string): EntityGraphics {
        return EntityGraphics.from(Object.keys(this.slots) as GraphicRole[], this.entries(key));
    }
}

/** The columns or the rows of a wall zone: from one to another, both included; an end left out reaches the board's. */
export class ZoneRange {
    from: number | null = null;
    to: number | null = null;
    /** A value the editor cannot read (a template use, a calculation), saved unchanged. */
    kept: unknown = undefined;

    static from(value: unknown): ZoneRange {
        const range = new ZoneRange();
        const isEnd = (end: unknown) => end === undefined || typeof end === 'number';
        if (typeof value === 'number') {
            range.from = range.to = value;
        } else if (isRecord(value) && hasKeys(value) && !hasKeys(unknownKeys(value, ['from', 'to'])) && isEnd(value['from']) && isEnd(value['to'])) {
            range.from = value['from'] as number | undefined ?? null;
            range.to = value['to'] as number | undefined ?? null;
        } else if (isSet(value)) {
            range.kept = structuredClone(value);
        }
        return range;
    }

    /** The cells it covers on an axis of `size` cells; null when it covers none, or when it is not known (`kept`). */
    within(size: number): { from: number; to: number } | null {
        const from = Math.max(0, this.from ?? 0);
        const to = Math.min(size - 1, this.to ?? size - 1);
        return this.kept !== undefined || from > to ? null : { from, to };
    }

    /** The saved value; undefined for the whole axis. */
    getSnakeParams(): unknown {
        if (this.kept !== undefined) {
            return structuredClone(this.kept);
        }
        if (this.from === null && this.to === null) {
            return undefined;
        }
        return this.from === this.to ? this.from : { ...(this.from !== null && { from: this.from }), ...(this.to !== null && { to: this.to }) };
    }
}

/** A part of the board whose walls have their own graphic, crash effect or both: an entry of `walls.regions`. */
export class WallZone {
    x = new ZoneRange();
    y = new ZoneRange();
    entity = new GraphicSlot();
    crash = new GraphicSlot();
    extra: JsonObject = {};
    /** An entry the editor cannot read, saved unchanged. */
    raw: unknown = undefined;

    static from(value: unknown): WallZone {
        const zone = new WallZone();
        if (!isRecord(value) || isTemplateUse(value)) {
            zone.raw = structuredClone(value);
            return zone;
        }
        zone.x = ZoneRange.from(value['x']);
        zone.y = ZoneRange.from(value['y']);
        zone.entity = GraphicSlot.from(value['entity']);
        zone.crash = GraphicSlot.from(value['on_player_crash'], true);
        zone.extra = unknownKeys(value, ['x', 'y', 'entity', 'on_player_crash']);
        return zone;
    }

    get readable(): boolean {
        return this.raw === undefined;
    }

    /** False while it changes nothing: it has neither a graphic nor an effect. */
    get complete(): boolean {
        return !this.readable || this.entity.isSet || this.crash.isSet;
    }

    /** The cells it covers on a board; null when it covers none or that is not known. */
    cellsOn(columns: number, rows: number): { fromI: number; toI: number; fromJ: number; toJ: number } | null {
        const x = this.x.within(columns);
        const y = this.y.within(rows);
        return !this.readable || x === null || y === null ? null : { fromI: y.from, toI: y.to, fromJ: x.from, toJ: x.to };
    }

    /** True when its place is known and it covers no cell of the board. */
    outside(columns: number, rows: number): boolean {
        return this.readable && [this.x, this.y].every(range => range.kept === undefined) && this.cellsOn(columns, rows) === null;
    }

    getSnakeParams(): unknown {
        if (!this.readable) {
            return structuredClone(this.raw);
        }
        const entries = { x: this.x, y: this.y, entity: this.entity, on_player_crash: this.crash };
        const saved = Object.entries(entries).map(([key, part]): [string, unknown] => [key, part.getSnakeParams()]);
        return { ...Object.fromEntries(saved.filter(([, value]) => value !== undefined)), ...structuredClone(this.extra) };
    }
}

/**
 * A section's `appearance`: the default graphic of each element and effect (`graphic_defaults`), the wall zones
 * (`walls.regions`) and the styles (`graphic_styles`). What the editor does not write (`graphic_elements`, names, definitions) is kept, and an entry the
 * author does not change is saved as loaded.
 */
export class SectionGraphics {
    entities: Record<GraphicEntity, EntityGraphics>;
    zones: WallZone[] = [];
    /** `walls.regions` when it is not a list. */
    keptZones: unknown = undefined;
    /** `graphic_defaults` when it cannot be read. */
    keptDefaults: unknown = undefined;
    readonly styles: GraphicStyles;
    /** The other keys of `appearance` and of `graphic_defaults`. */
    private extra: JsonObject = {};
    private defaultsExtra: JsonObject = {};
    private loadedWalls: JsonObject = {};
    private wallsSnapshot = '';
    private loaded: JsonObject | null = null;
    private snapshot = '';

    constructor(appearance: JsonObject | null = null) {
        this.extra = unknownKeys(appearance, ['graphic_defaults', 'graphic_styles']);
        this.styles = new GraphicStyles(appearance?.['graphic_styles']);
        const value = appearance?.['graphic_defaults'];
        if (isSet(value) && (!isRecord(value) || isTemplateUse(value))) {
            this.keptDefaults = structuredClone(value);
        }
        const defaults = this.keptDefaults === undefined ? asRecord(value) : {};
        this.defaultsExtra = unknownKeys(defaults, [...ENTITIES, 'fruit']);
        const read = (entity: GraphicEntity) => EntityGraphics.from(ENTITY_ROLES[entity], Object.fromEntries(
            Object.entries(defaults).filter(([key]) => key === entity || (entity === 'item' && key === 'fruit'))));
        this.entities = { snake: read('snake'), item: read('item'), normal_enemy: read('normal_enemy'), erratic_enemy: read('erratic_enemy'), walls: read('walls') };

        const { regions, ...wallsExtra } = this.entities.walls.extra;
        this.entities.walls.extra = wallsExtra;
        if (Array.isArray(regions)) {
            this.zones = regions.map(region => WallZone.from(region));
        } else if (isSet(regions)) {
            this.keptZones = regions;
        }
        this.loadedWalls = 'walls' in defaults ? structuredClone({ walls: defaults['walls'] }) : {};
        this.wallsSnapshot = JSON.stringify(this.buildWalls());
        this.loaded = structuredClone(appearance);
        this.snapshot = JSON.stringify(this.build());
    }

    slot(place: Pick<GraphicPlace, 'entity' | 'role'>): GraphicSlot {
        return this.entities[place.entity].slot(place.role);
    }

    /** The definition its `graphic_elements` give to a name. */
    definitionOf(name: string): unknown {
        const elements = this.extra['graphic_elements'];
        return (Array.isArray(elements) ? elements : [elements]).find((element: unknown) => isRecord(element) && element['name'] === name);
    }

    /** How many of its settings are on; the wall zones are one. */
    get count(): number {
        return [...ELEMENT_PLACES, ...EFFECT_PLACES].filter(place => this.slot(place).isSet).length
            + (this.zones.length > 0 || this.keptZones !== undefined ? 1 : 0) + (this.keptDefaults !== undefined ? 1 : 0) + this.styles.count;
    }

    /** True when a zone changes nothing: the section cannot be saved. */
    get incomplete(): boolean {
        return this.zones.some(zone => !zone.complete);
    }

    clone(): SectionGraphics {
        return new SectionGraphics(this.getSnakeParams());
    }

    private buildWalls(): JsonObject {
        const walls = this.entities.walls;
        const slots = Object.entries(walls.slots).filter(([, slot]) => slot.isSet).map(([role, slot]): [string, unknown] => [role, slot.getSnakeParams()]);
        const regions = this.zones.length > 0 ? this.zones.map(zone => zone.getSnakeParams()) : structuredClone(this.keptZones);
        const built: JsonObject = { ...Object.fromEntries(slots), ...(regions !== undefined && { regions }), ...structuredClone(walls.extra) };
        return hasKeys(built) ? { walls: built } : {};
    }

    private build(): JsonObject {
        const walls = this.buildWalls();
        const defaults: JsonObject = {
            ...Object.assign({}, ...ENTITIES.filter(entity => entity !== 'walls').map(entity => this.entities[entity].entries(entity))) as JsonObject,
            ...(JSON.stringify(walls) === this.wallsSnapshot ? structuredClone(this.loadedWalls) : walls),
            ...structuredClone(this.defaultsExtra)
        };
        const value = this.keptDefaults !== undefined ? structuredClone(this.keptDefaults) : hasKeys(defaults) ? defaults : undefined;
        const styles = this.styles.getSnakeParams();
        return { ...structuredClone(this.extra), ...(value !== undefined && { graphic_defaults: value }), ...(styles !== undefined && { graphic_styles: styles }) };
    }

    /** The saved `appearance`; null when it holds nothing. */
    getSnakeParams(): JsonObject | null {
        const built = this.build();
        if (JSON.stringify(built) === this.snapshot) {
            return structuredClone(this.loaded);
        }
        return hasKeys(built) ? built : null;
    }
}

/** True when the value is a graphic written where it is used, or a template use, which becomes one. */
function isWritten(value: unknown): boolean {
    return isTemplateUse(value) || (isRecord(value) && 'animation' in value);
}

/** True when a configuration sets a graphic by anything but its name, which needs engine 1.8.0. */
export function usesGraphics(value: unknown): boolean {
    if (Array.isArray(value)) {
        return value.some(usesGraphics);
    }
    if (!isRecord(value)) {
        return false;
    }
    const roles = (entry: unknown): unknown[] => [entry, ...Object.values(asRecord(entry))];
    const own = [
        ...roles(value['graphic']),
        ...Object.values(asRecord(value['graphic_defaults'])).flatMap(roles),
        ...[asRecord(asRecord(value['graphic_defaults'])['walls'])['regions']].flat().flatMap(roles)
    ];
    return own.some(isWritten) || Object.values(value).some(usesGraphics);
}

/** The `appearance` of a section that counts where another sets none, with templates applied, and how the editor names it. */
export interface SectionAppearance {
    source: string;
    /** The section's own profile: an `appearance` of the section replaces it as a whole. */
    profile?: boolean;
    appearance: unknown;
}

/** The graphics of a section that count where another sets none. */
export interface InheritedGraphics {
    source: string;
    profile?: boolean;
    graphics: SectionGraphics;
}

/** The graphic that applies where none is chosen: its value (a definition or a template use, or a name nothing defines) and where it comes from. */
export interface InheritedGraphic {
    source: string;
    value: unknown;
}

/** The definition a name stands for in the first of the sections that has it, or the value itself. */
export function namedGraphic(value: unknown, sections: readonly SectionGraphics[]): unknown {
    return typeof value === 'string' ? sections.map(section => section.definitionOf(value)).find(definition => definition !== undefined) ?? value : value;
}

/** What applies in a place its section leaves empty: the first of the sections read after it that sets it. */
export function inheritedGraphic(
    own: SectionGraphics | null, inherited: readonly InheritedGraphics[], place: Pick<GraphicPlace, 'entity' | 'role'>
): InheritedGraphic | null {
    const found = inherited.find(({ graphics }) => graphics.slot(place).isSet);
    const sections = [...(own === null ? [] : [own]), ...inherited.map(({ graphics }) => graphics)];
    return found === undefined ? null : { source: found.source, value: namedGraphic(found.graphics.slot(place).getSnakeParams(), sections) };
}

/** The graphics of a section's walls: the default one first, then the one of each zone that has one, in order. */
export interface WallGraphics {
    /** Their values (undefined: the game's own wall). */
    graphics: readonly unknown[];
    /** Which of them each cell of a board has if it holds a wall: a later zone wins. */
    on(columns: number, rows: number): (i: number, j: number) => number;
}

/** What a board shows besides walls: the snake's head and body, and the enemies of each type. */
export type BoardPiece = 'head' | 'body' | 'normal' | 'erratic';

/** The graphics of what a section's board shows (undefined: the game's own). */
export interface BoardGraphics {
    walls: WallGraphics;
    pieces: Readonly<Record<BoardPiece, unknown>>;
}

/** Those that apply in a section: its own, else those of the sections read after it. */
export function boardGraphics(own: SectionGraphics, inherited: readonly InheritedGraphics[]): BoardGraphics {
    const sections = [own, ...inherited.map(({ graphics }) => graphics)];
    const applying = (entity: GraphicPlace['entity'], role: GraphicRole) =>
        namedGraphic(sections.map(section => section.slot({ entity, role })).find(slot => slot.isSet)?.getSnakeParams(), sections);
    return {
        walls: wallGraphics(own, inherited),
        pieces: {
            head: applying('snake', 'head'), body: applying('snake', 'body'),
            normal: applying('normal_enemy', 'entity'), erratic: applying('erratic_enemy', 'entity')
        }
    };
}

/** The wall graphics that apply in a section (zones are not merged). */
function wallGraphics(own: SectionGraphics, inherited: readonly InheritedGraphics[]): WallGraphics {
    const sections = [own, ...inherited.map(({ graphics }) => graphics)];
    const base = sections.map(section => section.slot({ entity: 'walls', role: 'entity' })).find(slot => slot.isSet);
    const zones = (sections.find(section => section.zones.length > 0)?.zones ?? []).filter(zone => zone.entity.isSet);
    return {
        graphics: [base?.getSnakeParams(), ...zones.map(zone => zone.entity.getSnakeParams())].map(value => namedGraphic(value, sections)),
        on: (columns, rows) => {
            const areas = zones.map((zone, index) => ({ index: index + 1, cells: zone.cellsOn(columns, rows) })).reverse();
            return (i, j) => areas.find(({ cells }) => cells !== null && i >= cells.fromI && i <= cells.toI && j >= cells.fromJ && j <= cells.toJ)?.index ?? 0;
        }
    };
}
