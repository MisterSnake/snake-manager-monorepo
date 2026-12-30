import schema from '../engine/snake-engine.schema.json';
import { JsonObject, asRecord } from '../utils';
import { GraphicStyles, LIGHT_BLENDS, PROPORTION, STYLE_GROUPS, TINTS, USUAL_OUTLINE, isEditableLight, isEditableTint, lightColor, withLightColor, isNumberSetting, startingStyle, stylesInEffect, usesStyles } from './graphicStyles';
import { MapParameters } from './mapParameters';

const full = {
  spheres: { light_colors: [{ red: 150, green: 0, blue: 200, intensity: 10 }], softness: 40, degradation_direction: 225 },
  beveled_blocks: { beveled_proportion: 25, bevel_composition: [{ direction: 'left', lighten: 10 }] },
  walls: { color: { red: 9, green: 8, blue: 7 }, border_color: { red: 0, green: 0, blue: 0 }, beveled_proportion: 25, size: 100, transparency: 0, bevel_composition: [] }
};
const load = (section: JsonObject): MapParameters => {
  const map = new MapParameters();
  map.loadConfiguration(section);
  return map;
};

const MAP = '{{map_base_color}}';

describe('GraphicStyles', () => {
  it('puts back one group and leaves the others as they are now', () => {
    const styles = new GraphicStyles(full);
    const restore = styles.copyGroup('walls');
    styles.set('walls', 'size', 50);
    styles.unsetGroup('walls');
    styles.set('spheres', 'softness', 7);
    restore();
    expect(styles.getSnakeParams()).toEqual({ ...full, spheres: { ...full.spheres, softness: 7 } });
  });

  it('puts back a value kept as a whole that was cleared from a group', () => {
    const whole = { template: 'look' };
    const styles = new GraphicStyles(whole);
    const restore = styles.copyGroup('walls');
    styles.whole = undefined;
    styles.set('walls', 'size', 50);
    restore();
    expect(styles.getSnakeParams()).toEqual(whole);
  });

  it('knows the usual outline of the walls', () => {
    expect(schema.$defs.graphic_styles.properties.walls.properties.border_color.default).toEqual(USUAL_OUTLINE);
  });

  it('offers the ways of mixing a tint the engine has', () => {
    expect([...schema.$defs.graphic_tint_blend.enum].sort()).toEqual(['normal', 'screen']);
    expect(schema.$defs.graphic_tint_blend.default).toBe('normal');
    const tint = { direction: 'up', color: { red: 9 }, intensity: 5 };
    expect([{ ...tint, blend: 'normal' }, { ...tint, blend: 'screen' }].every(isEditableTint)).toBe(true);
    expect(isEditableTint({ ...tint, blend: 'additive' })).toBe(false);
  });

  it('offers the ways of mixing a light the engine has', () => {
    expect(LIGHT_BLENDS.map(({ key }) => key).sort()).toEqual([...schema.$defs.graphic_light_blend.enum].sort());
  });

  it('has the limits and the starting values of the engine schema', () => {
    const defs = schema.$defs as unknown as Record<string, JsonObject>;
    const groups = asRecord(defs['graphic_styles']['properties']);
    expect(STYLE_GROUPS.map(({ key }) => key)).toEqual(Object.keys(groups));
    for (const { key: group, settings } of STYLE_GROUPS) {
      const properties = asRecord(asRecord(groups[group])['properties']);
      expect(settings.map(({ key }) => key).sort()).toEqual(Object.keys(properties).sort());
      for (const setting of settings) {
        const definition = defs[String(asRecord(properties[setting.key])['$ref']).replace('#/$defs/', '')];
        if (isNumberSetting(setting)) {
          expect((definition['anyOf'] as unknown[])[0], setting.key).toEqual({ type: 'number', minimum: setting.min, maximum: setting.max });
          expect(definition['default']).toBe(setting.start);
        } else if (setting.key === 'bevel_composition') {
          expect(definition['default']).toEqual(setting.start);
        }
      }
    }
  });

  it('adds no key to a section that has none (spec: Optional styles, Untouched)', () => {
    const map = load({ game_speed: 9 });
    map.gameSpeed = 12;
    expect(map.getSnakeParams()).toEqual({ game_speed: 12 });
  });

  it('reads and writes every setting, and counts them', () => {
    const map = load({ appearance: { graphic_styles: full } });
    expect(map.graphics.count).toBe(11);
    map.graphics.styles.set('spheres', 'softness', 70);
    map.graphics.styles.set('walls', 'size', null);
    const { size, ...walls } = full.walls;
    void size;
    expect(map.getSnakeParams()).toEqual({ appearance: { graphic_styles: { ...full, spheres: { ...full.spheres, softness: 70 }, walls } } });
  });

  it('drops what is left with nothing, and keeps an empty list (spec: Usual shading in one map)', () => {
    const map = load({ appearance: { graphic_styles: { spheres: { softness: 40 } } } });
    map.graphics.styles.set('spheres', 'softness', null);
    expect(map.getSnakeParams()).toBeNull();
    map.graphics.styles.set('spheres', 'light_colors', []);
    expect(map.getSnakeParams()).toEqual({ appearance: { graphic_styles: { spheres: { light_colors: [] } } } });
  });

  it('keeps what it cannot edit and unknown keys, next to an edit (spec: Kept style values, Softness from a variable)', () => {
    const styles = { spheres: { softness: '{{map_current_level}}', shine: 3 }, beveled_blocks: { template: 'Look' }, walls: { bevel_composition: { template: 'Sides' } }, future: { a: 1 } };
    const map = load({ appearance: { graphic_styles: styles } });
    expect(map.getSnakeParams()).toEqual({ appearance: { graphic_styles: styles } });
    const read = map.graphics.styles;
    const setting = (group: number, index: number) => STYLE_GROUPS[group].settings[index];
    expect(read.kept('spheres', setting(0, 1))).toBe('{{map_current_level}}');
    expect(read.keptGroup('beveled_blocks')).toEqual({ template: 'Look' });
    expect(read.kept('walls', setting(2, 5))).toEqual({ template: 'Sides' });
    read.set('walls', 'size', 90);
    expect(map.getSnakeParams()).toEqual({ appearance: { graphic_styles: { ...styles, walls: { ...styles.walls, size: 90 } } } });
    read.clearGroup('beveled_blocks');
    read.set('spheres', 'softness', null);
    expect(asRecord(asRecord(map.getSnakeParams())['appearance'])['graphic_styles']).toEqual({ spheres: { shine: 3 }, walls: { ...styles.walls, size: 90 }, future: { a: 1 } });
  });

  it('keeps styles set by a template as a whole', () => {
    const map = load({ appearance: { graphic_styles: { template: 'Look' }, graphic_defaults: { walls: 'brick' } } });
    expect(map.graphics.styles.whole).toEqual({ template: 'Look' });
    expect(map.getSnakeParams()).toEqual({ appearance: { graphic_styles: { template: 'Look' }, graphic_defaults: { walls: 'brick' } } });
    map.graphics.styles.whole = undefined;
    expect(map.getSnakeParams()).toEqual({ appearance: { graphic_defaults: { walls: 'brick' } } });
  });

  it('tells which entries of the lists can be edited', () => {
    expect([{ red: 1 }, { red: 1, green: 2, blue: 3, intensity: 4 }].every(isEditableLight)).toBe(true);
    expect([{ color: MAP, intensity: 4 }, { color: { light: { color: MAP, quantity: 50 } } }, { color: { red: 1 } }].every(isEditableLight)).toBe(true);
    expect([MAP, { red: '{{map_current_level}}' }, { template: 'a' }, 4, { color: { template: 'a' } }, { color: MAP, red: 1 }, { color: MAP, intensity: { add: [1, 2] } }].some(isEditableLight)).toBe(false);
    expect([{ direction: 'up', lighten: -5 }, { direction: 'left', color: { red: 1 } }, { direction: 'up', color: MAP, intensity: 5 }].every(isEditableTint)).toBe(true);
    expect([{ direction: 'up' }, { direction: 'top', lighten: 1 }, { direction: 'up', color: { red: 1, alpha: 1 } }, { lighten: 4 }].some(isEditableTint)).toBe(false);
  });

  it('writes a light as before while its colour is fixed, and apart when it is not (spec: Fixed light, Light in the map\'s colour)', () => {
    const purple = { red: 120, green: 0, blue: 200, intensity: 40 };
    expect(lightColor(purple)).toEqual({ red: 120, green: 0, blue: 200 });
    expect(withLightColor(purple, { red: 1, green: 2, blue: 3 })).toEqual({ red: 1, green: 2, blue: 3, intensity: 40 });
    const apart = withLightColor(purple, MAP);
    expect(apart).toEqual({ color: MAP, intensity: 40 });
    // that form is kept, also with a fixed colour
    expect(withLightColor(apart, { red: 1, green: 2, blue: 3 })).toEqual({ color: { red: 1, green: 2, blue: 3 }, intensity: 40 });
    const loaded = { appearance: { graphic_styles: { spheres: { light_colors: [purple, { color: { red: 9 }, intensity: 1 }] } } } };
    expect(load(loaded).getSnakeParams()).toEqual(loaded);
  });

  it('merges the sections by setting, a list as a whole, and takes from the saved ones what a template sets', () => {
    const own = new GraphicStyles({ spheres: { light_colors: [], softness: { template: 'Soft' } } });
    const global = new GraphicStyles({ ...full, spheres: { ...full.spheres, softness: 5 } });
    expect(stylesInEffect([own, global], { spheres: { softness: 88 } })).toEqual({ ...full, spheres: { light_colors: [], softness: 88, degradation_direction: 225 } });
    expect(stylesInEffect([own, global])).toEqual({ ...full, spheres: { light_colors: [], degradation_direction: 225 } });
    expect(stylesInEffect([new GraphicStyles()])).toEqual({});
  });

  it('starts a setting of the walls at what the beveled blocks have (spec: From the blocks)', () => {
    const own = new GraphicStyles({ beveled_blocks: { beveled_proportion: 40, bevel_composition: [] } });
    const inherited = [{ source: 'g', styles: new GraphicStyles({ beveled_blocks: { beveled_proportion: 10 } }) }];
    expect(startingStyle(own, inherited, 'walls', PROPORTION)).toBe(40);
    expect(startingStyle(new GraphicStyles(), inherited, 'walls', PROPORTION)).toBe(10);
    expect(startingStyle(own, inherited, 'beveled_blocks', PROPORTION)).toBe(25);
    // an empty list is the game's own sides
    expect(startingStyle(own, inherited, 'walls', TINTS)).toHaveLength(4);
  });
});

describe('usesStyles', () => {
  it('finds a background of its own, styles and the new shapes and keys', () => {
    const graphic = (frame: object) => ({ define_templates: [{ template_value: { animation: [frame] } }] });
    for (const value of [{ background_base_color: { red: 1 } }, { background_color_variation: 0 }, { appearance: { graphic_styles: {} } },
      graphic({ beveled_block: {} }), graphic({ sphere: { softness: 3 } })]) {
      expect(usesStyles({ custom_maps: [{ general: value }] }), JSON.stringify(value)).toBe(true);
    }
    expect(usesStyles({ custom_maps: [{ general: { base_color: { red: 1 }, ...graphic({ sphere: { size: 3 } }) } }] })).toBe(false);
  });
});

describe("the background's colours in a section", () => {
  it('reads, writes and clears them, next to the walls (spec: Dark background, Back to one colour)', () => {
    const map = load({ base_color: { red: 9, green: 9, blue: 9 }, background_base_color: { red: 0, green: 0, blue: 0 }, background_color_variation: 12 });
    expect(map.separateBackground).toBe(true);
    expect(map.getSnakeParams()).toEqual({ base_color: { red: 9, green: 9, blue: 9 }, background_base_color: { red: 0, green: 0, blue: 0 }, background_color_variation: 12 });
    map.backgroundColor = null;
    delete map.generation.background_color_variation;
    expect(map.separateBackground).toBe(false);
    expect(map.getSnakeParams()).toEqual({ base_color: { red: 9, green: 9, blue: 9 } });
  });

  it('keeps those it cannot read', () => {
    const section = { background_base_color: { template: 'Night' }, background_color_variation: '{{map_current_level}}' };
    const map = load(section);
    expect(map.separateBackground).toBe(true);
    expect(map.getSnakeParams()).toEqual(section);
  });
});
