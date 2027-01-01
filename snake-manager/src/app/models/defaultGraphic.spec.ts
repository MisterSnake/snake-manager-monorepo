import schema from '../engine/snake-engine.schema.json';
import { JsonObject, asRecord } from '../utils';
import {
  DEFAULT_GRAPHIC_DEFINITIONS, DEFAULT_GRAPHIC_FIELDS, DefaultGraphicPlace, defaultGraphicSettings, gameDefaults, isEffectPlace, settingStyle, startingSetting, withGameDefault
} from './defaultGraphic';
import { FruitData } from './FruitData';
import {
  LIGHTS, MAX_STAR_COLORS, MIN_STAR_COLORS, SOFTNESS, TINTS, isChoiceSetting, isColorListSetting, isColorSetting, isNumberSetting, usesEffectSettings, usesStyles
} from './graphicStyles';
import { MapParameters } from './mapParameters';
import { EntityGraphics, SectionGraphics, WallZone, boardGraphics, inheritedGraphic, usesGraphics } from './sectionGraphics';

const defs = schema.$defs as unknown as Record<string, JsonObject>;
const own = (settings: JsonObject = {}) => ({ default_graphic: settings });
const blue = { red: 0, green: 0, blue: 200 };

describe('settings of the default graphics', () => {
  it('are those of the engine schema in each place, with their limits', () => {
    for (const place of Object.keys(DEFAULT_GRAPHIC_FIELDS) as DefaultGraphicPlace[]) {
      const properties = asRecord(asRecord(asRecord(defs[DEFAULT_GRAPHIC_DEFINITIONS[place]]['properties'])['default_graphic'])['properties']);
      const fields = DEFAULT_GRAPHIC_FIELDS[place];
      expect(fields.map(({ key }) => key).sort(), place).toEqual(Object.keys(properties).sort());
      for (const field of fields) {
        const property = asRecord(properties[field.key]);
        const definition = '$ref' in property ? defs[String(property['$ref']).replace('#/$defs/', '')] : property;
        if (isNumberSetting(field)) {
          const { type, ...limits } = asRecord((definition['anyOf'] as unknown[])[0]);
          expect(limits, `${place} ${field.key}`).toEqual({ minimum: field.min, maximum: field.max });
          expect(type === 'integer' && field.step !== undefined, `${place} ${field.key}`).toBe(false);
          expect(property['default'] ?? definition['default'], `${place} ${field.key}`).toBe(field.start);
        } else if (isChoiceSetting(field)) {
          expect(field.options.map(({ key }) => key)).toEqual(definition['enum']);
          expect(field.start).toBe(definition['default']);
        } else if (isColorListSetting(field)) {
          expect(definition).toMatchObject({ minItems: MIN_STAR_COLORS, maxItems: MAX_STAR_COLORS, default: field.start });
        } else if (isColorSetting(field)) {
          expect(gameDefaults(schema, place)[field.key], `${place} ${field.key}`).toBeDefined();
        }
      }
    }
    expect(gameDefaults(schema, 'item.entity')['leaves_color']).toEqual({ red: 25, green: 100, blue: 50 });
    expect(gameDefaults(null, 'item.entity')).toEqual({});
  });

  it('start, in an effect, at the value the schema gives in its place', () => {
    const start = (place: DefaultGraphicPlace, key: string, defaults = gameDefaults(schema, place)) => {
      const setting = withGameDefault(DEFAULT_GRAPHIC_FIELDS[place].find(field => field.key === key)!, place, defaults);
      return isColorSetting(setting) ? null : startingSetting(setting, undefined);
    };
    expect(start('walls.on_player_crash', 'reach')).toBe(1.5);
    expect(start('item.on_eat', 'reach')).toBe(5);
    expect(start('item.on_eat', 'fade_from')).toBe(100);
    expect(start('item.on_eat', 'movement')).toBe('slow_down');
    // another engine can have others; without one, those known here
    expect(start('item.on_eat', 'duration', { duration: 12, movement: 'steady' })).toBe(12);
    expect(start('item.on_eat', 'movement', { movement: 'steady' })).toBe('steady');
    expect(start('item.on_eat', 'movement', { movement: 'other' })).toBe('slow_down');
    expect(start('walls.on_player_crash', 'colors', {})).toHaveLength(3);
    expect((Object.keys(DEFAULT_GRAPHIC_FIELDS) as DefaultGraphicPlace[]).filter(isEffectPlace)).toHaveLength(4);
  });

  it('take the style in effect: of the spheres, or of the walls and then the blocks', () => {
    const styles = { spheres: { softness: 80, light_colors: [] }, beveled_blocks: { beveled_proportion: 40, bevel_composition: [{ direction: 'up', lighten: 1 }] }, walls: { beveled_proportion: 10 } };
    const [color, , proportion, size, , tints] = DEFAULT_GRAPHIC_FIELDS['walls.zone'];
    expect(settingStyle(styles, 'walls.zone', proportion)).toEqual({ source: 'the settings of the walls', value: 10 });
    expect(settingStyle(styles, 'walls.zone', tints)?.source).toBe('the beveled blocks');
    expect(settingStyle(styles, 'walls.zone', size)).toBeNull();
    expect(settingStyle(styles, 'walls.zone', color)).toBeNull();
    expect(settingStyle(styles, 'item.entity', SOFTNESS)?.value).toBe(80);
    expect(settingStyle(null, 'item.entity', SOFTNESS)).toBeNull();
    expect(startingSetting(SOFTNESS, 80)).toBe(80);
    expect(startingSetting(SOFTNESS, '{{map_current_level}}')).toBe(40);
    // an empty list is the game's own shading
    expect(startingSetting(LIGHTS, [])).toEqual(LIGHTS.start);
    expect(startingSetting(TINTS, undefined)).toEqual(TINTS.start);
  });
});

describe("the game's own graphic in a slot", () => {
  const head = { entity: 'snake', role: 'head' } as const;
  const load = (graphic_defaults: JsonObject) => {
    const map = new MapParameters();
    map.loadConfiguration({ appearance: { graphic_defaults } });
    return map;
  };
  const defaultsOf = (map: MapParameters) => asRecord(asRecord(map.getSnakeParams())['appearance'])['graphic_defaults'];

  it('is read and saved with only what is set (Blue snake)', () => {
    const map = load({ snake: { head: own() } });
    const { settings, isSet } = map.graphics.slot(head);
    expect(isSet).toBe(true);
    settings!.set('color', blue);
    expect(defaultsOf(map)).toEqual({ snake: { head: own({ color: blue }) } });
    settings!.set('color', null);
    expect(defaultsOf(map)).toEqual({ snake: { head: own() } });
    map.graphics.slot(head).clear();
    expect(map.getSnakeParams()).toBeNull();
  });

  it('is saved as loaded, with kept and unknown settings next to an edit, also in the short form', () => {
    const settings = { softness: '{{map_current_level}}', eyes_color: { template: 'Red' }, shine: 3 };
    for (const value of [{ snake: { head: own(settings) } }, { item: own(settings) }, { fruit: own(settings), walls: own({ glow: 1 }) }]) {
      expect(defaultsOf(load(value))).toEqual(value);
    }
    const map = load({ item: own(settings) });
    map.graphics.slot({ entity: 'item', role: 'entity' }).settings!.set('color', blue);
    expect(defaultsOf(map)).toEqual({ item: { entity: own({ ...settings, color: blue }) } });
  });

  it('is kept as loaded with other keys', () => {
    const graphics = new SectionGraphics({ graphic_defaults: { item: { entity: { ...own(), duration: 3 }, on_eat: { ...own(), duration: 3 } }, walls: { entity: own({ template: 'x' } as JsonObject) } } });
    for (const place of [{ entity: 'item', role: 'entity' }, { entity: 'item', role: 'on_eat' }, { entity: 'walls', role: 'entity' }] as const) {
      expect(graphics.slot(place).settings).toBeNull();
      expect(graphics.slot(place).kept).toBeDefined();
    }
    expect(defaultGraphicSettings(own({ size: 1 }))).toEqual({ size: 1 });
  });

  it('replaces a template, and a template replaces it', () => {
    const slot = EntityGraphics.ofItem({ entity: { template: 'Coin' } }).slot('entity');
    const { use } = slot;
    slot.chooseDefault();
    expect(slot.getSnakeParams()).toEqual(own());
    slot.choose(use!);
    expect(slot.getSnakeParams()).toEqual({ template: 'Coin' });
  });

  it('round trips in an item', () => {
    for (const graphic of [own({ color: blue }), { entity: own({ color: blue }), on_eat: { template: 'Sparks' } }]) {
      const fruit = new FruitData();
      fruit.loadConfiguration({ x: 1, y: 2, graphic });
      expect(fruit.getSnakeParams()).toEqual({ x: 1, y: 2, graphic });
    }
  });

  it('makes a zone complete, also without settings (Zone without settings)', () => {
    const zone = WallZone.from({ x: 1, entity: own() });
    expect(zone.complete).toBe(true);
    expect(zone.getSnakeParams()).toEqual({ x: 1, entity: own() });
  });

  it('comes before the inherited one, and is inherited with its settings', () => {
    const global = { source: 'global', graphics: new SectionGraphics({ graphic_defaults: { item: { entity: { template: 'Coin' } }, snake: { head: own({ color: blue }) } } }) };
    const map = new SectionGraphics({ graphic_defaults: { item: { entity: own() }, walls: { regions: [{ x: 0, entity: { template: 'Ice' } }, { entity: own() }] } } });
    expect(map.slot({ entity: 'item', role: 'entity' }).getSnakeParams()).toEqual(own());
    expect(inheritedGraphic(map, [global], head)?.value).toEqual(own({ color: blue }));
    const board = boardGraphics(map, [global]);
    expect(board.pieces.head).toEqual(own({ color: blue }));
    // the later zone takes those cells back to the game's walls
    expect(board.walls.graphics[board.walls.on(5, 5)(0, 0)]).toEqual(own());
  });

  it('needs the engine with styles, not only the one with graphics', () => {
    const configuration = { custom_maps: [{ general: { appearance: { graphic_defaults: { item: { entity: own() } } } } }] };
    expect(usesStyles(configuration)).toBe(true);
    expect(usesGraphics(configuration)).toBe(false);
    expect(usesEffectSettings(configuration)).toBe(false);
  });

  it('needs, in an effect, the engine with their settings and not the one with styles', () => {
    const crash = { on_player_crash: own({ duration: 30 }) };
    for (const general of [
      { appearance: { graphic_defaults: { walls: crash } } },
      { appearance: { graphic_defaults: { walls: { regions: [{ x: 0, ...crash }] } } } },
      { fruit_list: [{ x: 0, y: 0, graphic: { on_eat: own() } }] },
      { define_templates: [{ template_name: 'a', template_value: { graphic: { on_eat: { template_parameter: 'e', default_value: own() } } } }] }
    ]) {
      const configuration = { custom_maps: [{ general }] };
      expect([usesEffectSettings(configuration), usesStyles(configuration)], JSON.stringify(general)).toEqual([true, false]);
    }
    // what an item does when it is eaten is not its effect
    expect(usesEffectSettings({ fruit_list: [{ on_eat: { add_score: 1 }, graphic: { on_eat: { template: 'Sparks' } } }] })).toBe(false);
  });
});
