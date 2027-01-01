import { FormGroup } from '@angular/forms';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { stubEngine } from '../../../testing/graphics';
import { testImports, testProviders } from '../../../testing/test-setup';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { GlobalAdventure } from '../../models/globalAdventure';
import { SectionParameters } from '../../models/sectionParameters';
import { JsonObject, asRecord } from '../../utils';
import { AdventureContext } from '../../variables/adventure-context';
import { SectionCommand } from './section-context';
import { SectionHostControls, SectionParametersComponent } from './section-parameters.component';

const own = (settings: JsonObject = {}) => ({ default_graphic: settings });
const red = { red: 200, green: 0, blue: 0 };
const templates = [{ template_name: 'Ice', _editor: { kind: 'graphic_wall' }, template_value: { animation: [{ sphere: { size: 11 } }] } }];
const walls = Array.from({ length: 15 }, (_, i) => new Array<number>(20).fill(i === 0 ? 1 : 0));

describe("The game's graphics with settings, in a section (spec: graphic-assignment)", () => {
  let fixture: ComponentFixture<SectionParametersComponent>;
  let element: HTMLElement;
  let stub: ReturnType<typeof stubEngine>;
  let events: Subject<SectionCommand>;
  let host: FormGroup<SectionHostControls>;
  let section: SectionParameters;

  async function open({ global = {}, map = {} }: { global?: JsonObject; map?: JsonObject } = {}) {
    stub = stubEngine();
    TestBed.configureTestingModule({
      imports: [...testImports], providers: [...testProviders, AdventureContext, { provide: EngineLoaderService, useValue: stub.loader }]
    });
    const configuration = { general_configurations: { general: { define_templates: templates, ...global } }, custom_maps: [{ general: map }] };
    TestBed.inject(AdventureContext).update(configuration);
    const adventure = new GlobalAdventure();
    adventure.loadConfiguration(configuration);
    section = adventure.mapList![0].parametersGeneral!;
    const fallbacks = [{ source: "the adventure's general section", section: adventure.generalGlobalConfiguration! }];
    fixture = TestBed.createComponent(SectionParametersComponent);
    element = fixture.nativeElement;
    document.body.append(element);
    events = new Subject<SectionCommand>();
    host = new FormGroup<SectionHostControls>({});
    for (const [name, value] of Object.entries({ section, scope: 'map', key: 'k', hostGroup: host, events, fallbacks, mapIndex: 0 })) {
      fixture.componentRef.setInput(name, value);
    }
    await settle();
    await click('#k_graphicsToggle');
  }
  afterEach(() => {
    element.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  async function settle() {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await new Promise(resolve => setTimeout(resolve));
    }
    fixture.detectChanges();
  }
  async function click(selector: string) {
    const target = element.querySelector<HTMLElement>(selector);
    if (target === null) {
      throw new Error(`no ${selector}`);
    }
    target.click();
    await settle();
  }
  async function pick(selector: string, value: string) {
    const input = element.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await settle();
  }
  async function choose(selector: string, value: string) {
    const select = element.querySelector<HTMLSelectElement>(selector)!;
    select.value = value;
    select.dispatchEvent(new Event('change'));
    await settle();
  }
  /** Adds a step to a colour, by the id of the colour. */
  async function addStep(id: string, operation: string) {
    await click(`${id}_step_add`);
    await click(`[id="${id.slice(1)}_step_add"] + .offered [data-step="${operation}"]`);
  }
  const sources = (id: string) => Array.from(element.querySelectorAll(`${id}_source option`), option => option.getAttribute('value'));
  /** Writes the section as a draft does, which leaves what is open as it is. */
  const write = () => events.next({ keep: () => undefined, rename: () => undefined });
  const defaults = () => { write(); return asRecord(asRecord(section.getSnakeParams())['appearance'])['graphic_defaults']; };
  const text = (selector: string) => element.querySelector(selector)?.textContent?.trim();
  /** The settings each drawing of the board's walls was made with. */
  const board = (place = 'walls.entity') => stub.defaults.filter(drawn => drawn.place === place && drawn.options.autoReproducir === false)
    .map(({ options }) => asRecord(options)['parametros']);

  it('saves nothing for a section only opened and saved (Untouched)', async () => {
    await open();
    await click('#k_graphics_elementsToggle');
    await click('#k_graphics_snake_head_adjust');
    await click('#k_graphics_snake_head_ok');
    expect(host.dirty).toBe(false);
    expect(defaults()).toBeUndefined();
  });

  it("saves the settings of the game's effects, of the section and of a zone (Longer crash, One enemy, Zone with only an effect)", async () => {
    await open({ map: { walls, appearance: { graphic_defaults: { walls: { regions: [{ x: 0 }] } } } } });
    await click('#k_graphics_effectsToggle');
    expect(Array.from(element.querySelectorAll('.graphic-slot-note'), note => note.textContent)).toEqual(['Also when the snake crashes into itself.']);
    await click('#k_graphics_walls_on_player_crash_adjust');
    await click('#k_graphics_walls_on_player_crash_default_duration_define');
    await pick('#k_graphics_walls_on_player_crash_default_duration', '30');
    await click('#k_graphics_walls_on_player_crash_ok');
    await click('#k_graphics_normal_enemy_on_player_crash_adjust');
    await click('#k_graphics_normal_enemy_on_player_crash_default_color_define');
    await pick('#k_graphics_normal_enemy_on_player_crash_default_color', '#00c800');
    await click('#k_graphics_normal_enemy_on_player_crash_ok');
    expect(text('[data-group="effects"] .group-summary')).toBe('Crash into a wall, Crash into a normal enemy');
    await click('#k_graphics_wallsToggle');
    expect(element.querySelector('.zone-incomplete')).not.toBeNull();
    await click('#k_graphics_zone_0_crash_choose');
    await click('.graphic-slot--open [data-option="default"]');
    expect(element.querySelector('.zone-incomplete')).toBeNull();
    expect(defaults()).toEqual({
      walls: { on_player_crash: own({ duration: 30 }), regions: [{ x: 0, on_player_crash: own() }] },
      normal_enemy: { on_player_crash: own({ color: { red: 0, green: 200, blue: 0 } }) }
    });
  });

  it('saves the colour alone, counts it, and the board follows it (Blue snake)', async () => {
    await open({ map: { walls, snake: { head: { x: 3, y: 3 }, tail: [{ x: 2, y: 3 }] } } });
    await click('#k_graphics_elementsToggle');
    await click('#k_graphics_snake_head_adjust');
    await click('#k_graphics_snake_head_default_color_define');
    expect(defaults()).toEqual({ snake: { head: own({ color: { red: 0, green: 100, blue: 60 } }) } });
    await pick('#k_graphics_snake_head_default_color', '#0000c8');
    const color = { red: 0, green: 0, blue: 200 };
    expect(defaults()).toEqual({ snake: { head: own({ color }) } });
    expect(host.dirty).toBe(true);
    expect(text('[data-group="elements"] .group-summary')).toBe('Snake head');
    expect(board('snake.head').at(-1)).toEqual({ color });
    expect(board('snake.body').every(parameters => parameters === undefined)).toBe(true);
  });

  it("makes the snake from the map's colour (Snake that contrasts, Snake)", async () => {
    await open({ map: { walls, base_color: { red: 1, green: 2, blue: 3 }, snake: { head: { x: 3, y: 3 }, tail: [{ x: 2, y: 3 }] } } });
    await click('#k_graphics_elementsToggle');
    const color = { rotate_hue: { color: '{{map_base_color}}', degrees: 180 } };
    for (const part of ['head', 'body']) {
      const id = `#k_graphics_snake_${part}_default_color`;
      await click(`#k_graphics_snake_${part}_adjust`);
      await click(`${id}_define`);
      expect(sources(id)).toEqual(['fixed', 'map', 'background']);
      await choose(`${id}_source`, 'map');
      await addStep(id, 'rotate_hue');
      await pick(`${id}_step_0_slider`, '180');
      await click(`#k_graphics_snake_${part}_ok`);
    }
    expect(defaults()).toEqual({ snake: { head: own({ color }), body: own({ color }) } });
    expect(board('snake.head').at(-1)).toEqual({ color });
    expect(board('snake.body').at(-1)).toEqual({ color });
  });

  it('makes all the walls from the colour generated for each (Greyer walls, On the board)', async () => {
    await open({ map: { walls } });
    await click('#k_graphics_wallsToggle');
    await click('#k_graphics_walls_entity_adjust');
    const id = '#k_graphics_styles_walls_color';
    await click(`${id}_define`);
    expect(sources(id)).toEqual(['fixed', 'map', 'background', 'cell']);
    await choose(`${id}_source`, 'cell');
    expect(text('.wall-settings .each-wall')).toBe("Each wall gets its own shade of the map's color: its color variation is already part of it.");
    await addStep(id, 'saturate');
    await pick(`${id}_step_0_slider`, '-40');
    const color = { saturate: { color: '{{cell_generated_color}}', quantity: -40 } };
    events.next('save');
    expect(asRecord(section.getSnakeParams())['appearance']).toEqual({ graphic_styles: { walls: { color } } });
    const drawn = stub.defaults.filter(({ place, options }) => place === 'walls.entity' && options.autoReproducir === false).at(-1)!;
    expect(drawn.options.estilos).toMatchObject({ walls: { color } });
    expect(drawn.options.variables!.map_color_variation).toBe(0);
    // the colour of the map still counts for them
    expect(text('.colour-uses')).toBe('Used by the walls, the background and graphics that start from the map\'s color. The walls make their own color from it, with the settings in "Walls".');
  });

  it('gives the walls an outline that starts black (Green outline, Shade of its own wall)', async () => {
    await open({ map: { walls } });
    await click('#k_graphics_wallsToggle');
    await click('#k_graphics_walls_entity_adjust');
    const id = '#k_graphics_styles_walls_border_color';
    expect(text('[data-setting="border_color"] .style-inherited')).toBe('Black');
    const saved = () => { write(); return asRecord(section.getSnakeParams())['appearance']; };
    await click(`${id}_define`);
    expect(saved()).toEqual({ graphic_styles: { walls: { border_color: { red: 0, green: 0, blue: 0 } } } });
    expect(sources(id)).toEqual(['fixed', 'map', 'background', 'cell']);
    await choose(`${id}_source`, 'cell');
    await addStep(id, 'darken');
    const border_color = { darken: { color: '{{cell_generated_color}}', quantity: 20 } };
    expect(saved()).toEqual({ graphic_styles: { walls: { border_color } } });
    expect(stub.defaults.filter(({ place, options }) => place === 'walls.entity' && options.autoReproducir === false).at(-1)!.options.estilos).toMatchObject({ walls: { border_color } });
  });

  it('has the settings of the walls in their place, and clears them with it (From the Walls place)', async () => {
    await open();
    await click('#k_graphics_wallsToggle');
    await click('#k_graphics_walls_entity_adjust');
    expect(Array.from(element.querySelectorAll('.wall-settings [data-setting]'), row => row.getAttribute('data-setting')))
      .toEqual(['color', 'border_color', 'beveled_proportion', 'size', 'transparency', 'bevel_composition']);
    expect(host.dirty).toBe(false);
    await click('#k_graphics_styles_walls_size_define');
    const appearance = () => { write(); return asRecord(section.getSnakeParams())['appearance']; };
    expect(appearance()).toEqual({ graphic_styles: { walls: { size: 100 } } });
    expect(text('[data-group="walls"] .group-summary')).toBe('All the walls');
    expect(text('[data-group="styles"] .group-summary')).toBe('None set');
    await click('#k_graphics_walls_entity_ok');
    await click('#k_graphics_walls_entity_choose');
    await click('[data-option="default"]');
    expect(appearance()).toEqual({ graphic_defaults: { walls: { entity: own() } }, graphic_styles: { walls: { size: 100 } } });
    await click('#k_graphics_walls_entity_clear');
    expect(appearance()).toBeUndefined();
    expect(text('[data-group="elements"] .group-summary')).toBe('None set');
  });

  it("gives all the walls a colour of their own, apart from the map's (Colour of the walls)", async () => {
    const base_color = { red: 1, green: 2, blue: 3 };
    await open({ map: { walls, base_color } });
    await click('#k_graphics_wallsToggle');
    await click('#k_graphics_walls_entity_adjust');
    expect(text('.wall-settings [data-setting="color"] .style-inherited')).toBe("The map's color");
    const id = '#k_graphics_styles_walls_color';
    await click(`${id}_define`);
    await pick(id, '#c80000');
    const notes = () => Array.from(element.querySelectorAll('.colour-uses'), note => note.textContent);
    expect(notes()).toEqual(["Used by the background and graphics that start from the map's color. All the walls have their own color."]);
    const onBoard = () => stub.defaults.filter(({ place, options }) => place === 'walls.entity' && options.autoReproducir === false).at(-1)!;
    expect(onBoard().options.estilos).toMatchObject({ walls: { color: red } });
    expect(text('label[for="k_backgroundSame"]')).toBe("The map's color");
    // the colour of the map does not change with it, nor it with that of the map
    expect(element.querySelector<HTMLInputElement>('#base_color_k')!.value).toBe('#010203');
    await pick('#base_color_k', '#00ff00');
    expect(element.querySelector<HTMLInputElement>(id)!.value).toBe('#c80000');
    expect(onBoard().options.estilos).toMatchObject({ walls: { color: red } });
    events.next('save');
    const params = asRecord(section.getSnakeParams());
    expect([params['base_color'], params['appearance']]).toEqual([{ red: 0, green: 255, blue: 0 }, { graphic_styles: { walls: { color: red } } }]);
    await click(`${id}_define`);
    expect(notes()).toEqual(['Used by the walls, the background and graphics that start from the map\'s color. All the walls can have their own color instead, in "Walls".']);
  });

  it("inherits the colour of all the walls, over the map's own, also in a zone", async () => {
    await open({ global: { appearance: { graphic_styles: { walls: { color: red } } } }, map: { base_color: { red: 1, green: 2, blue: 3 } } });
    expect(text('.colour-uses')).toContain("All the walls have their own color, from the adventure's general section.");
    await click('#k_graphics_wallsToggle');
    await click('#k_graphics_walls_entity_adjust');
    expect(text('.wall-settings [data-setting="color"] .style-inherited')).toBe("From the adventure's general section");
    await click('#k_graphics_walls_entity_ok');
    await click('#k_graphics_zone_add');
    await click('#k_graphics_zone_0_entity_choose');
    await click('[data-option="default"]');
    await click('#k_graphics_zone_0_entity_adjust');
    expect(text('.wall-zone [data-setting="color"] .style-inherited')).toBe('From the settings of the walls');
    await click('#k_graphics_zone_0_entity_default_color_define');
    expect(element.querySelector<HTMLInputElement>('#k_graphics_zone_0_entity_default_color')!.value).toBe('#c80000');
  });

  it('says beside the colours of the walls that a graphic sets their look (Walls with a graphic, Background made from it)', async () => {
    const wall = (entity: JsonObject) => ({ appearance: { graphic_defaults: { walls: { entity } } } });
    await open({ global: wall({ template: 'Ice' }), map: { background_base_color: red } });
    const notes = () => Array.from(element.querySelectorAll('.colour-uses'), note => note.textContent);
    const uses = "Used by wall zones with the game's walls and graphics that start from the map's color.";
    expect(notes()).toEqual([`${uses} All the walls have their own graphic, from the adventure's general section.`]);
    expect(element.querySelector('.map-colours .colour-uses')).not.toBeNull();
    // the game's walls take the map's colours again
    await click('#k_graphics_wallsToggle');
    await click('#k_graphics_walls_entity_choose');
    await click('[data-option="default"]');
    expect(notes()[0]).toContain("Used by the walls and graphics that start from the map's color.");
    await click('#k_graphics_walls_entity_choose');
    await click('.graphic-option:not([data-option="default"])');
    expect(notes()).toEqual([`${uses} All the walls have their own graphic.`]);
    // a background made from the map's colour uses it too
    await choose('#background_base_color_k_source', 'map');
    expect(notes()[0]).toContain("Used by wall zones with the game's walls, the background and graphics");
  });

  it('adjusts the walls also where the default ones are inherited, not where a graphic is', async () => {
    await open({ global: { appearance: { graphic_defaults: { walls: { entity: own() }, item: { entity: own({ color: red }) } } } } });
    await click('#k_graphics_elementsToggle');
    await click('#k_graphics_wallsToggle');
    expect(element.querySelector('#k_graphics_walls_entity_adjust')).not.toBeNull();
    expect(element.querySelector('#k_graphics_item_entity_adjust')).toBeNull();
    // drawn as it is inherited
    expect(stub.defaults.filter(({ place, destroyed }) => place === 'item.entity' && !destroyed).map(({ options }) => asRecord(options)['parametros'])).toEqual([{ color: red }]);
  });

  describe('wall zones', () => {
    it('take the walls of the game with their own colour, over the style of the walls (Red corner)', async () => {
      await open({ map: { walls, appearance: { graphic_styles: { walls: { beveled_proportion: 10 }, beveled_blocks: { beveled_proportion: 40, bevel_composition: [] } } } } });
      await click('#k_graphics_wallsToggle');
      await click('#k_graphics_zone_add');
      expect(host.valid).toBe(false);
      await click('#k_graphics_zone_0_entity_choose');
      await click('[data-option="default"]');
      expect(host.valid).toBe(true);
      expect(defaults()).toEqual({ walls: { regions: [{ entity: own() }] } });
      await click('#k_graphics_zone_0_entity_adjust');
      const inherited = (setting: string) => text(`.wall-zone [data-setting="${setting}"] .style-inherited`);
      expect(['color', 'beveled_proportion', 'size', 'bevel_composition'].map(inherited))
        .toEqual(["The map's color", '10 %, from the settings of the walls', 'The game decides', "The game's usual shading, from the beveled blocks"]);
      await click('#k_graphics_zone_0_entity_default_color_define');
      // the map's colour, which the engine tells
      expect(defaults()).toEqual({ walls: { regions: [{ entity: own({ color: { red: 0, green: 200, blue: 0 } }) }] } });
      await pick('#k_graphics_zone_0_entity_default_color', '#c80000');
      expect(defaults()).toEqual({ walls: { regions: [{ entity: own({ color: red }) }] } });
      expect(board().at(-1)).toEqual({ color: red });
      expect(stub.defaults.at(-1)!.options.estilos).toMatchObject({ walls: { beveled_proportion: 10 } });
    });

    it('take the generated colour, also in their tints', async () => {
      await open({ map: { walls, appearance: { graphic_defaults: { walls: { regions: [{ x: 0, entity: own() }] } } } } });
      await click('#k_graphics_wallsToggle');
      await click('#k_graphics_zone_0_entity_adjust');
      const id = '#k_graphics_zone_0_entity_default_';
      await click(`${id}color_define`);
      await choose(`${id}color_source`, 'cell');
      expect(text('.wall-zone .each-wall')).toContain('already part of it');
      await click(`${id}bevel_composition_define`);
      await choose(`${id}bevel_composition_0_kind`, 'mix');
      await choose(`${id}bevel_composition_0_color_source`, 'cell');
      const cell = '{{cell_generated_color}}';
      expect(defaults()).toMatchObject({ walls: { regions: [{ entity: own({ color: cell, bevel_composition: [{ direction: 'left', color: cell, intensity: 30 }, {}, {}, {}] }) }] } });
    });

    it('show those inherited with their settings', async () => {
      await open({ global: { appearance: { graphic_defaults: { walls: { regions: [{ x: 0, entity: own({ size: 50 }) }] } } } } });
      await click('#k_graphics_wallsToggle');
      expect(element.querySelector('.inherited-zone .default-graphic')).not.toBeNull();
      expect(stub.defaults.filter(({ destroyed }) => !destroyed).map(({ place, options }) => [place, asRecord(options)['parametros']])).toEqual([['walls.entity', undefined], ['walls.entity', { size: 50 }]]);
    });
  });

  it("draws each item's fruit in its row: its own, its template's or the default (Yellow and green)", async () => {
    vi.stubGlobal('IntersectionObserver', class {
      constructor(private readonly tell: (entries: { isIntersecting: boolean }[]) => void) {}
      observe() { this.tell([{ isIntersecting: true }]); }
      disconnect() { /* nothing */ }
    });
    const [yellow, green] = [{ color: { red: 200, green: 200, blue: 0 } }, { color: { red: 0, green: 200, blue: 0 } }];
    const lime = { template_name: 'lime', _editor: { kind: 'fruit_item' }, template_value: { graphic: { entity: own(green) } } };
    const fruit_list = [{ x: 0, y: 2, graphic: { entity: own(yellow) } }, { x: 1, y: 2, template: 'lime' }, { x: 2, y: 2 }];
    await open({ global: { define_templates: [...templates, lime] }, map: { walls, fruit_list } });
    const rows = Array.from(element.querySelectorAll('app-item-preview canvas'), canvas =>
      asRecord(stub.defaults.find(drawn => drawn.canvas === canvas && !drawn.destroyed)?.options)['parametros']);
    expect(rows).toEqual([yellow, green, undefined]);
  });
});
