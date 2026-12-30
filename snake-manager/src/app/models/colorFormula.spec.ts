import schema from '../engine/snake-engine.schema.json';
import { JsonObject } from '../utils';
import { COLOR_SOURCES, COLOR_STEPS, ColorFormula, PLACE_SOURCES, describeSteps, newColorStep, plainColor, usesColorFormulas } from './colorFormula';

const MAP = '{{map_base_color}}';
const BACKGROUND = '{{map_background_base_color}}';
const load = (value: unknown): ColorFormula => {
  const formula = ColorFormula.load(value);
  if (formula === null) {
    throw new Error(`Not editable: ${JSON.stringify(value)}`);
  }
  return formula;
};

describe('ColorFormula', () => {
  it('has the operations, limits and defaults of the engine schema', () => {
    const definitions = schema.$defs as unknown as Record<string, { required?: string[]; properties: Record<string, { anyOf?: JsonObject[] }> }>;
    const names = Object.keys(definitions).filter(name => name.startsWith('graphic_operation_')).map(name => name.slice('graphic_operation_'.length));
    expect(COLOR_STEPS.map(step => step.operation as string).sort()).toEqual(names.sort());
    for (const { operation, amount, second } of COLOR_STEPS) {
      const { properties, required } = definitions[`graphic_operation_${operation}`];
      const colors = second ? ['color1', 'color2'] : ['color'];
      expect(Object.keys(properties).filter(key => key !== 'cut_percentage'), operation).toEqual([...colors, ...(amount === null ? [] : [amount.key])]);
      if (amount === null) {
        continue;
      }
      const number = properties[amount.key].anyOf?.[0] ?? {};
      expect(required?.includes(amount.key), operation).toBe(amount.default === undefined);
      expect(number['default'], operation).toBe(amount.default);
      // the engine sets no limits to a turn, nor to how vivid: those are the editor's
      if (operation !== 'rotate_hue' && operation !== 'accentuate') {
        expect([number['minimum'], number['maximum']], operation).toEqual([amount.min, amount.max]);
      }
      expect(amount.start).toBeGreaterThanOrEqual(amount.min);
      expect(amount.start).toBeLessThanOrEqual(amount.max);
    }
  });

  it('starts from the colours of the engine schema', () => {
    expect(Object.values(COLOR_SOURCES).map(({ name }) => name).filter(name => JSON.stringify(schema.$defs.graphic_wall_color_variable).includes(name))).toHaveLength(3);
  });

  it('saves the steps from the inside out (spec: Two steps, Another order)', () => {
    const darken = { ...newColorStep('darken'), amount: 20 };
    const turn = { ...newColorStep('rotate_hue'), amount: 30 };

    expect(new ColorFormula(MAP, [darken, turn]).getSnakeParams()).toEqual({ rotate_hue: { color: { darken: { color: MAP, quantity: 20 } }, degrees: 30 } });
    expect(new ColorFormula(MAP, [turn, darken]).getSnakeParams()).toEqual({ darken: { color: { rotate_hue: { color: MAP, degrees: 30 } }, quantity: 20 } });
  });

  it('saves a colour without steps alone, with its transparency (spec: Plain colour)', () => {
    expect(new ColorFormula({ red: 1, green: 2, blue: 3, alpha: 90 }).getSnakeParams()).toEqual({ red: 1, green: 2, blue: 3, alpha: 90 });
    expect(new ColorFormula(MAP).getSnakeParams()).toBe(MAP);
    // the operations do not take it
    expect(new ColorFormula({ red: 1, alpha: 90 }, [newColorStep('light')]).getSnakeParams()).toEqual({ light: { color: { red: 1 }, quantity: 20 } });
  });

  it('mixes with another colour of the map (spec: Mixture with the background)', () => {
    expect(new ColorFormula(MAP, [{ operation: 'bring_closer', second: BACKGROUND, amount: 30, extra: {} }]).getSnakeParams())
      .toEqual({ bring_closer: { color1: MAP, color2: BACKGROUND, percentage: 30 } });
  });

  it('loads and saves the same formula (spec: Untouched formula)', () => {
    for (const value of [
      { red: 5 }, '{{cell_generated_color}}', '{{ map_base_color }}', { darken: { color: MAP } },
      { accentuate: { color: { multiply_colors: { color1: { red: 1 }, color2: BACKGROUND } }, percentage: 140, cut_percentage: 60 } },
      { saturate: { color: MAP, quantity: { multiply: ['{{map_current_level}}', 10] } } },
      { bring_closer: { color1: { offset_channels: { color: MAP, quantity: -30 } }, color2: { red: 9 } } }
    ]) {
      expect(load(value).getSnakeParams()).toEqual(value);
    }
  });

  it('does not read what it cannot edit (spec: Kept formulas)', () => {
    for (const value of [
      { gradient: [MAP, BACKGROUND] }, { darken: { color: { options: [MAP] } } }, { darken: { color: MAP, quantity: { sen: 5 } } },
      { darken: { color: MAP, quantity: { add: [1, { sen: 5 }] } } }, { darken: { color: MAP, quantity: 5, speed: 1 } }, { darken: { color: MAP }, light: { color: MAP } },
      { bring_closer: { color1: MAP, color2: { darken: { color: MAP } } } }, { bring_closer: { color1: MAP } }, { darken: { quantity: 5 } },
      { template: 'x' }, { red: '{{map_current_level}}' }, '{{map_current_level}}', {}, 'red', null, undefined, 5
    ]) {
      expect(ColorFormula.load(value), JSON.stringify(value)).toBeNull();
    }
  });
});

describe('the colours of a section', () => {
  it('start from what the engine schema takes in each place (spec: Starting colours of each place)', () => {
    const definitions = schema.$defs as unknown as Record<string, { pattern?: string; type?: string }>;
    const names = (pattern: string | undefined) => (/\((.*)\)/.exec(pattern ?? '')?.[1] ?? '').split('|');
    const taken = (place: keyof typeof PLACE_SOURCES) => PLACE_SOURCES[place].map(source => COLOR_SOURCES[source].name);
    expect(taken('graphics')).toEqual(names(definitions['graphic_color_variable'].pattern));
    expect(taken('walls')).toEqual(names(definitions['graphic_wall_color_variable'].pattern));
    // the base colour is only an object, the background also the variable of the map's colour
    expect([definitions['base_color'].type, taken('base_color')]).toEqual(['object', []]);
    const [variable] = schema.$defs.shared_section.properties.background_base_color.anyOf as { pattern?: string }[];
    expect(taken('background_base_color')).toHaveLength(1);
    expect(new RegExp(variable.pattern!).test(`{{${taken('background_base_color')[0]}}}`)).toBe(true);
    expect(new RegExp(variable.pattern!).test(BACKGROUND)).toBe(false);
  });

  it('can start from calculated channels, with steps', () => {
    const calculated = { red: { multiply: ['{{map_current_level}}', 30] }, green: 5 };
    const value = { darken: { color: calculated, quantity: 20 } };
    expect(ColorFormula.load(value)).toBeNull();
    const formula = ColorFormula.load(value, true)!;
    expect(formula.start).toEqual(calculated);
    expect(formula.getSnakeParams()).toEqual(value);
    // unknown keys stay while it has no steps, and none is lost by loading it
    expect(ColorFormula.load({ red: 1, note: 'a' }, true)!.getSnakeParams()).toEqual({ red: 1, note: 'a' });
    expect(new ColorFormula({}, [newColorStep('light')]).getSnakeParams()).toEqual({ light: { color: { red: 0, green: 0, blue: 0 }, quantity: 20 } });
    expect(ColorFormula.load({ red: { template: 'a' } }, true)).toBeNull();
  });

  it('are plain only with numbers in their channels', () => {
    expect(plainColor({ red: 200 })).toEqual({ red: 200, green: 0, blue: 0 });
    for (const value of [null, MAP, { darken: { color: { red: 200 } } }, { red: '{{map_current_level}}' }, { template: 'a' }]) {
      expect(plainColor(value)).toBeNull();
    }
  });

  it('say their steps in a line', () => {
    const steps = load({ rotate_hue: { color: { darken: { color: MAP } }, degrees: { add: [1, 2] } } }).steps;
    expect(describeSteps(steps)).toBe('2 steps: Darken 10 %, Turn the hue (calculated)');
    expect(describeSteps(steps.slice(0, 1))).toBe('1 step: Darken 10 %');
    expect(describeSteps([newColorStep('multiply_colors'), newColorStep('rotate_hue')])).toBe('2 steps: Multiply by a colour, Turn the hue 30°');
  });
});

describe('usesColorFormulas', () => {
  const use = (color: unknown) => ({ custom_maps: [{ general: { appearance: { graphic_defaults: { item: { entity: { template: { template_name: 'gem', color } } } } } } }] });
  const body = (color: unknown) => ({ define_templates: [{ template_name: 'gem', template_value: { animation: [{ circle: { size: 5, color } }] } }] });

  it('finds the generated colour, an operation in a parameter and the new operations', () => {
    expect(usesColorFormulas(use({ darken: { color: MAP } }))).toBe(true);
    expect(usesColorFormulas(body({ template_parameter: 'main', default_value: { darken: { color: MAP } } }))).toBe(true);
    expect(usesColorFormulas(body('{{cell_generated_color}}'))).toBe(true);
    expect(usesColorFormulas(body({ screen_colors: { color1: MAP, color2: MAP } }))).toBe(true);
    expect(usesColorFormulas(body({ rotate_hue: { color: MAP, degrees: 5 } }))).toBe(true);
    expect(usesColorFormulas(body({ darken: { color: MAP, quantity: 5 } }))).toBe(true);
  });

  it('finds any formula in the colours of a section, its styles and the settings of its graphics', () => {
    const lighter = { light: { color: { red: 1 }, quantity: 5 } };
    const section = (value: object) => ({ general_configurations: { general: value } });
    const styled = (light: unknown) => section({ appearance: { graphic_styles: { spheres: { light_colors: [light] } } } });
    for (const value of [{ base_color: lighter }, { background_base_color: lighter }, { background_base_color: MAP },
      { appearance: { graphic_defaults: { snake: { head: { default_graphic: { color: lighter } } } } } }]) {
      expect(usesColorFormulas(section(value)), JSON.stringify(value)).toBe(true);
    }
    expect(usesColorFormulas(styled({ color: MAP, intensity: 5 }))).toBe(true);
    expect(usesColorFormulas(styled({ red: 5, intensity: 5 }))).toBe(true);
    expect(usesColorFormulas(styled({ red: 5, intensity: 5, blend: 'normal' }))).toBe(false);
    const tinted = (blend: object) => section({ appearance: { graphic_styles: { beveled_blocks: { bevel_composition: [{ direction: 'up', color: { red: 5 }, ...blend }] } } } });
    expect([{}, { blend: 'normal' }, { blend: 'screen' }].map(blend => usesColorFormulas(tinted(blend)))).toEqual([false, false, true]);
    expect(usesColorFormulas(section({ appearance: { graphic_styles: { walls: { border_color: { red: 5 } } } } }))).toBe(true);
    expect(usesColorFormulas(section({ base_color: { red: 1 }, background_base_color: { red: { add: [1, 2] } }, appearance: { graphic_styles: { walls: { color: MAP } } } }))).toBe(false);
  });

  it('says nothing of what older engines draw', () => {
    expect(usesColorFormulas(use({ red: 5 }))).toBe(false);
    expect(usesColorFormulas(use(MAP))).toBe(false);
    expect(usesColorFormulas(body({ light: { color: MAP, quantity: 5 } }))).toBe(false);
  });
});
