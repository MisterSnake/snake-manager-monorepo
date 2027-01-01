import { TestBed } from '@angular/core/testing';
import { AdventureContext } from '../variables/adventure-context';
import { checkConfiguration, sectionPath } from './configuration-check';
import { ConfigurationTools, EngineLoaderService } from './engine-loader.service';
import { SchemaValidator } from './schema-validator';
import schema from './snake-engine.schema.json';
import { ConfiguracionResuelta, OpcionesResolucion } from './snake-engine';
import { asRecord } from '../utils';

/** A stand-in for the engine's resolver: the sections as written, for the device asked (no templates involved here). */
function fakeResolve(configuration: unknown, options: OpcionesResolucion = {}): ConfiguracionResuelta {
  const device = options.dispositivo ?? 'desktop';
  const pick = (level: unknown) => Object.fromEntries(['general', device].filter(key => asRecord(level)[key] !== undefined)
    .map(key => [key, asRecord(asRecord(level)[key])]));
  const maps = asRecord(configuration)['custom_maps'];
  const map = Array.isArray(maps) ? maps[(options.mapa ?? 1) - 1] : undefined;
  return { general_configurations: pick(asRecord(configuration)['general_configurations']), custom_map: map === undefined ? null : pick(map) };
}

const tools: ConfigurationTools = { resolve: fakeResolve, validator: new SchemaValidator(schema) };

describe('checkConfiguration', () => {
  it('reports a negative margin in the map section that holds it (spec: Invalid value)', () => {
    const configuration = {
      general_configurations: { general: { lives: 3 } },
      custom_maps: [{ general: { game_speed: 5 } }, { desktop: { default_strategy_item_fail: { retry: 2, margin: -1 } } }]
    };

    expect(checkConfiguration(configuration, tools)).toEqual([
      { section: 'custom_maps[1].desktop', path: '/default_strategy_item_fail/margin', message: 'must be at least 0' }
    ]);
  });

  it('says once that a graphic template cannot be drawn, without what is wrong in it (spec: Graphic that cannot be drawn)', () => {
    const graphic = { template_name: 'gem', _editor: { kind: 'graphic_item' }, template_value: { animation: [{ circle: { sise: 3 } }, { triangle: {} }] } };
    const configuration = { general_configurations: { general: {} }, custom_maps: [{ general: { define_templates: [graphic] } }] };
    expect(checkConfiguration(configuration, tools).filter(problem => problem.template === 'gem')).toEqual([
      { section: 'custom_maps[0].general', template: 'gem', path: '', message: 'the game cannot draw this graphic' }
    ]);
  });

  describe('graphics in use (spec: graphic-assignment)', () => {
    const drawable = { animation: [{ circle: { size: 30 } }] };
    const broken = { animation: [{ circle: { sise: 3 } }] };
    const using = (graphic: object) => ({
      general_configurations: { general: {} },
      custom_maps: [{
        general: {
          appearance: { graphic_defaults: { snake: { head: graphic }, walls: { on_player_crash: graphic, regions: [{ x: { from: 0, to: 3 }, y: 0, entity: graphic }] } } },
          walls: [[0]], fruit_list: [{ x: 0, y: 0, graphic: { entity: graphic, on_eat: graphic } }]
        }
      }]
    });

    it('accepts the form the editor saves, in every place', () => {
      expect(checkConfiguration(using(drawable), tools)).toEqual([]);
    });

    it('tells where the colour of each wall is used in the graphic of something else', () => {
      const wall = { animation: [{ circle: { size: 30, color: { darken: { color: '{{cell_generated_color}}', quantity: 20 } } } }] };
      const problems = checkConfiguration(using(wall), tools);
      expect(new Set(problems.map(problem => problem.message))).toEqual(new Set(['only the graphics of walls can use the map\'s color varied per wall']));
      expect(problems.map(problem => problem.path)).toEqual([
        '/appearance/graphic_defaults/snake/head', '/appearance/graphic_defaults/walls/on_player_crash', '/fruit_list/0/graphic/entity', '/fruit_list/0/graphic/on_eat'
      ]);
      const general = { appearance: { graphic_defaults: { walls: { entity: wall }, item: wall } } };
      expect(checkConfiguration({ general_configurations: { general } }, tools).map(({ section, path }) => [section, path]))
        .toEqual([['general_configurations.general', '/appearance/graphic_defaults/item']]);
      const template = (kind: string) => ({ general_configurations: { general: { define_templates: [{ template_name: 'a', _editor: { kind }, template_value: wall }] } } });
      expect(checkConfiguration(template('graphic_wall'), tools)).toEqual([]);
      expect(checkConfiguration(template('graphic_item'), tools)).toMatchObject([{ template: 'a', message: 'the game cannot draw this graphic' }]);
    });

    it('says once for each place that a graphic cannot be drawn, not what is wrong in it', () => {
      const problems = checkConfiguration(using(broken), tools);
      expect(new Set(problems.map(problem => problem.message))).toEqual(new Set(['the game cannot draw this graphic']));
      expect(problems.map(problem => problem.path).sort()).toEqual([
        '/appearance/graphic_defaults/snake/head', '/appearance/graphic_defaults/walls/on_player_crash', '/appearance/graphic_defaults/walls/regions/0/entity',
        '/fruit_list/0/graphic/entity', '/fruit_list/0/graphic/on_eat'
      ]);
    });

    it("tells which setting of the game's own graphic is wrong, in every place", () => {
      const own = (settings: object) => ({ default_graphic: settings });
      expect(checkConfiguration({ custom_maps: [{ general: { appearance: { graphic_defaults: { item: { entity: own({}) }, walls: { entity: own({}), regions: [{ entity: own({}) }] } } } } }] }, tools)).toEqual([]);
      const gold = { template_name: 'gold', _editor: { kind: 'fruit_item' }, template_value: { graphic: { entity: own({ softness: 0, color: { template_parameter: 'c' } }) } } };
      const problems = checkConfiguration({
        custom_maps: [{ general: {
          define_templates: [gold],
          appearance: { graphic_defaults: { snake: { head: own({ softness: 101, eyes_color: { red: 300 } }) }, item: own({ softness: 0 }), walls: { regions: [{ entity: own({ size: 101, softness: 3 }) }] } } },
          walls: [[0]], fruit_list: [{ x: 0, y: 0, graphic: { entity: own({ softness: 200 }) } }]
        } }]
      }, tools);
      expect(problems.map(({ path, message }) => `${path}: ${message}`).sort()).toEqual([
        '/appearance/graphic_defaults/item/default_graphic/softness: must be at least 1',
        '/appearance/graphic_defaults/snake/head/default_graphic/eyes_color/red: must be at most 255',
        '/appearance/graphic_defaults/snake/head/default_graphic/softness: must be at most 100',
        '/appearance/graphic_defaults/walls/regions/0/entity/default_graphic/size: must be at most 100',
        '/appearance/graphic_defaults/walls/regions/0/entity/default_graphic/softness: is not a key the game knows',
        '/fruit_list/0/graphic/entity/default_graphic/softness: must be at most 100',
        '/graphic/entity/default_graphic/softness: must be at least 1'
      ]);
    });

    it("tells which setting of the game's effects is wrong (spec: Out of range)", () => {
      const own = (settings: object) => ({ default_graphic: settings });
      const check = (settings: object) => checkConfiguration({ custom_maps: [{ general: { appearance: { graphic_defaults: {
        item: { on_eat: own(settings) }, walls: { regions: [{ x: 0, on_player_crash: own({ points: 2, colors: [] }) }] }
      } } } }] }, tools).map(({ path, message }) => `${path}: ${message}`);
      const zone = '/appearance/graphic_defaults/walls/regions/0/on_player_crash/default_graphic';
      const problems = check({ rays: 40, points: 5 });
      expect(problems).toContain('/appearance/graphic_defaults/item/on_eat/default_graphic/rays: must be at most 16');
      expect(problems).toContain('/appearance/graphic_defaults/item/on_eat/default_graphic/points: is not a key the game knows');
      expect(problems).toContain(`${zone}/points: must be at least 3`);
      expect(problems.some(problem => problem.startsWith(`${zone}/colors: `))).toBe(true);
      // a value of the game is a valid one
      expect(check({ duration: '{{map_current_level}}' }).some(problem => problem.includes('duration'))).toBe(false);
    });

    it('keeps the place of a problem in the range of a zone', () => {
      const configuration = { custom_maps: [{ general: { appearance: { graphic_defaults: { walls: { regions: [{ x: 'a', entity: drawable }] } } } } }] };
      expect(checkConfiguration(configuration, tools).map(problem => problem.path)).toEqual(['/appearance/graphic_defaults/walls/regions/0/x']);
    });
  });

  it('checks every device and reports a global problem once', () => {
    const configuration = {
      general_configurations: { general: { lives: 0 }, mobile: { game_speed: 99 } },
      custom_maps: [{}, {}]
    };

    expect(checkConfiguration(configuration, tools)).toEqual([
      { section: 'general_configurations.general', path: '/lives', message: 'must be at least 1' },
      { section: 'general_configurations.mobile', path: '/game_speed', message: 'must be at most 43' }
    ]);
  });

  it('checks typed template bodies as partial values', () => {
    const configuration = {
      custom_maps: [{
        general: {
          define_templates: [
            { template_name: 'golden', template_value: { on_eat: { add_score: { template_parameter: 'points' } }, y: -2 }, _editor: { kind: 'fruit_item' } },
            { template_name: 'free', template_value: { anything: true } },
            { template_name: 'odd', template_value: 1, _editor: { kind: 'not_a_kind' } }
          ]
        }
      }]
    };

    expect(checkConfiguration(configuration, tools)).toEqual([
      { section: 'custom_maps[0].general', template: 'golden', path: '/y', message: 'must be at least 0' }
    ]);
  });

  describe('appearance percentages in effect', () => {
    const zero = (...kinds: string[]) => Object.fromEntries(kinds.map(kind => [`${kind}_appearance_probability`, 0]));
    const where = (configuration: unknown) => checkConfiguration(configuration, tools).map(problem => problem.message.split(':')[0]);

    it('names the map and device when the sections add up to 0 (spec: Zero across sections)', () => {
      const configuration = {
        general_configurations: { general: zero('walls', 'normal_enemy') },
        custom_maps: [{}, { general: zero('random_enemy', 'necessary_fruit') }]
      };

      expect(where(configuration)).toEqual(['On desktop, map 2', 'On mobile, map 2']);
    });

    it('takes each one from the first section of the device that sets it', () => {
      const all = zero('walls', 'normal_enemy', 'random_enemy', 'necessary_fruit');
      expect(where({ custom_maps: [{ general: all, mobile: { walls_appearance_probability: 10 } }] })).toEqual(['On desktop, map 1']);
    });

    it('counts a value a template leaves in the resolved section', () => {
      // what the resolver gives for a section whose profile sets one of the four to 0
      const resolve = () => ({
        general_configurations: {},
        custom_map: { general: zero('walls', 'normal_enemy', 'random_enemy', 'necessary_fruit') }
      });
      const problems = checkConfiguration({ custom_maps: [{ general: { template: 'calm' } }] }, { ...tools, resolve });

      expect(problems.map(problem => problem.section)).toEqual(['custom_maps[0].general', 'custom_maps[0].general']);
    });
  });

  it('names sections as the problems do', () => {
    expect(sectionPath(null, 'desktop')).toBe('general_configurations.desktop');
    expect(sectionPath(2, 'general')).toBe('custom_maps[2].general');
  });
});

describe('AdventureContext.check', () => {
  function context(loaded: ConfigurationTools | null) {
    TestBed.configureTestingModule({
      providers: [AdventureContext, { provide: EngineLoaderService, useValue: { loadConfigurationTools: () => Promise.resolve(loaded) } }]
    });
    return TestBed.inject(AdventureContext);
  }

  it('keeps the problems the engine finds', async () => {
    const adventure = context(tools);
    await adventure.check({ general_configurations: { general: { lives: 0 } } });
    expect(adventure.problems().map(problem => problem.path)).toEqual(['/lives']);
  });

  it('finds none without the engine tools (degraded mode)', async () => {
    const adventure = context(null);
    await adventure.check({ general_configurations: { general: { lives: 0 } } });
    expect(adventure.problems()).toEqual([]);
  });
});
