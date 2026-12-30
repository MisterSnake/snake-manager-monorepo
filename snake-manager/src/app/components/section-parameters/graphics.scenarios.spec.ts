import { FormGroup } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { stubEngine } from '../../../testing/graphics';
import { testImports, testProviders } from '../../../testing/test-setup';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { GlobalAdventure } from '../../models/globalAdventure';
import { GraphicKind } from '../../models/templateLibrary';
import { SectionParameters } from '../../models/sectionParameters';
import { JsonObject, asRecord } from '../../utils';
import { AdventureContext } from '../../variables/adventure-context';
import { eSelectButton } from '../../enums/eSelectButton';
import { WallsComponent } from '../walls/walls.component';
import { SectionCommand, SectionFallback } from './section-context';
import { SectionHostControls, SectionParametersComponent, SectionScope } from './section-parameters.component';

// without inner templates, which only the API expands
const plain = (name: string, kind: GraphicKind, size: number, more: JsonObject = {}) => ({
  template_name: name, _editor: { kind }, template_value: { animation: [{ sphere: { size } }], ...more }
});
const templates = [
  plain('Dragon', 'graphic_snake_head', 10), plain('Ice', 'graphic_wall', 11), plain('Lava', 'graphic_wall', 12, { duration: 2 }),
  plain('Orc', 'graphic_enemy', 13), plain('Sparks', 'graphic_effect', 14), plain('Coin', 'graphic_item', 15)
];
const grid = (rows: number, columns: number) => Array.from({ length: rows }, () => new Array<number>(columns).fill(0));
/** A board of the smallest size the editor takes, with that many walls. */
const walled = (walls: number) => Array.from({ length: 15 }, (_, i) => Array.from({ length: 20 }, (__, j) => i * 20 + j < walls ? 1 : 0));

describe('Graphics of a section (spec: graphic-assignment)', () => {
  let fixture: ComponentFixture<SectionParametersComponent>;
  let element: HTMLElement;
  let stub: ReturnType<typeof stubEngine>;
  let events: Subject<SectionCommand>;
  let host: FormGroup<SectionHostControls>;
  let section: SectionParameters;

  /** Opens a map's general section, or the global one, of an adventure whose global section defines the templates. */
  async function open(scope: SectionScope, { global = {}, map = {} }: { global?: JsonObject; map?: JsonObject } = {}) {
    stub = stubEngine();
    TestBed.configureTestingModule({
      imports: [...testImports], providers: [...testProviders, AdventureContext, { provide: EngineLoaderService, useValue: stub.loader }]
    });
    const configuration = { general_configurations: { general: { define_templates: templates, ...global } }, custom_maps: [{ general: map }] };
    TestBed.inject(AdventureContext).update(configuration);
    const adventure = new GlobalAdventure();
    adventure.loadConfiguration(configuration);
    const general = adventure.generalGlobalConfiguration!;
    section = scope === 'global' ? general : adventure.mapList![0].parametersGeneral!;
    const fallbacks: SectionFallback[] = scope === 'global' ? [] : [{ source: "the adventure's general section", section: general }];
    fixture = TestBed.createComponent(SectionParametersComponent);
    element = fixture.nativeElement;
    events = new Subject<SectionCommand>();
    host = new FormGroup<SectionHostControls>({});
    for (const [name, value] of Object.entries({ section, scope, key: 'k', hostGroup: host, events, fallbacks, mapIndex: scope === 'map' ? 0 : null })) {
      fixture.componentRef.setInput(name, value);
    }
    await settle();
    await click('#k_graphicsToggle');
  }
  async function settle() {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await new Promise(resolve => setTimeout(resolve));
    }
    fixture.detectChanges();
  }
  async function click(selector: string) {
    const target = element.querySelector<HTMLButtonElement>(selector);
    if (target === null) {
      throw new Error(`no ${selector}`);
    }
    target.click();
    await settle();
  }
  async function choose(slot: string, option: string) {
    await click(`#k_graphics_${slot}_choose`);
    await click(`[data-option="${option}"]`);
  }
  async function type(selector: string, value: string) {
    const input = element.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('change'));
    await settle();
  }
  const saved = () => { events.next('save'); return asRecord(section.getSnakeParams())['appearance']; };
  const defaultsOf = (value: unknown) => asRecord(value)['graphic_defaults'];
  const summary = () => element.querySelector('.map-graphics .card-summary')!.textContent;
  const text = (selector: string) => element.querySelector(selector)?.textContent?.trim();

  it('chooses the default graphic of each element (Snake for the whole game, Another wall on one map)', async () => {
    await open('global');
    await click('#k_graphics_elementsToggle');
    expect(Array.from(element.querySelectorAll('.graphic-slot-label'), label => label.textContent))
      .toEqual(['Snake head', 'Snake body', 'Item', 'Normal enemy', 'Erratic enemy']);
    await choose('snake_head', 'Dragon');
    await choose('erratic_enemy_entity', 'Orc');
    expect(host.dirty).toBe(true);
    expect(summary()).toBe('2 set');
    expect(text('[data-group="elements"] .group-summary')).toBe('Snake head, Erratic enemy');
    expect(saved()).toEqual({ graphic_defaults: { snake: { head: { template: 'Dragon' } }, erratic_enemy: { entity: { template: 'Orc' } } } });
  });

  it("shows the game's own graphics where nothing is chosen, in the map's colours (Default graphics of the game)", async () => {
    await open('map');
    await click('#k_graphics_elementsToggle');
    await click('#k_graphics_effectsToggle');
    expect(stub.defaults.map(({ place }) => place)).toEqual(['snake.head', 'snake.body', 'item.entity', 'normal_enemy.entity', 'erratic_enemy.entity',
      'item.on_eat', 'walls.on_player_crash', 'normal_enemy.on_player_crash', 'erratic_enemy.on_player_crash']);
    expect(stub.defaults[4].options.variables).toMatchObject({ map_base_color: { red: 0, green: 200, blue: 0 } });
    await click('#k_graphics_elementsToggle');
    expect(stub.defaults.filter(({ destroyed }) => destroyed)).toHaveLength(5);
    await click('#k_graphics_wallsToggle');
    expect(stub.defaults.at(-1)!.place).toBe('walls.entity');
  });

  it('has all the walls and then the zones in one group (Group of the walls)', async () => {
    await open('map', { map: { appearance: { graphic_defaults: { walls: { entity: { template: 'Ice' }, regions: [{ x: 0, entity: { template: 'Lava' } }] } } } } });
    expect(Array.from(element.querySelectorAll('.graphics-group > button > span:first-child'), label => label.textContent)).toEqual(['Elements', 'Walls', 'Effects', 'Colours and styles']);
    expect(text('[data-group="elements"] .group-summary')).toBe('None set');
    expect(text('[data-group="walls"] .group-summary')).toBe('All the walls, 1 zone');
    await click('#k_graphics_wallsToggle');
    expect(Array.from(element.querySelectorAll('[data-group="walls"] .graphic-slot-label'), label => label.textContent)).toEqual(['All the walls', 'Walls', 'Crash effect']);
  });

  it('chooses the default effects in a map (Crash into a wall)', async () => {
    await open('map');
    await click('#k_graphics_effectsToggle');
    expect(Array.from(element.querySelectorAll('.graphic-slot-label'), label => label.textContent))
      .toEqual(['When an item is eaten', 'Crash into a wall', 'Crash into a normal enemy', 'Crash into an erratic enemy']);
    await choose('walls_on_player_crash', 'Sparks');
    expect(saved()).toEqual({ graphic_defaults: { walls: { on_player_crash: { template: 'Sparks' } } } });
  });

  it('counts the colour and a graphic (Colour and a graphic)', async () => {
    await open('map', { map: { base_color: { red: 1, green: 2, blue: 3 } } });
    await click('#k_graphics_wallsToggle');
    await choose('walls_entity', 'Ice');
    expect(summary()).toBe('2 set');
  });

  it('forgets the choice on Cancel', async () => {
    await open('map');
    await click('#k_graphics_wallsToggle');
    await choose('walls_entity', 'Ice');
    events.next('cancel');
    await settle();
    expect(summary()).toBe('None set: the game decides');
    expect(section.graphics.getSnakeParams()).toBeNull();
  });

  describe('inherited', () => {
    const global = { appearance: { graphic_defaults: { walls: 'brick', item: { entity: { template: 'Coin' } } }, graphic_elements: [{ name: 'brick', animation: [{ sphere: { size: 21 } }] }] } };

    it('draws what the global section gives, by template or by name (Map without its own head, Clearing)', async () => {
      await open('map', { global, map: { appearance: { graphic_defaults: { walls: { entity: { template: 'Ice' } } } } } });
      await click('#k_graphics_elementsToggle');
      await click('#k_graphics_wallsToggle');
      const sizes = () => stub.previews.filter(preview => !preview.destroyed).map(({ definition }) => JSON.stringify(definition['animation']));
      expect(text('[data-param-field="appearance.graphic_defaults.item.entity"] .graphic-slot-inherited')).toBe("From the adventure's general section");
      expect(sizes()).toEqual(['[{"sphere":{"size":15}}]', '[{"sphere":{"size":11}}]']);
      await click('#k_graphics_walls_entity_clear');
      expect(sizes()).toEqual(['[{"sphere":{"size":15}}]', '[{"sphere":{"size":21}}]']);
      expect(saved()).toBeUndefined();
    });

    it("counts the profile's graphics only while the section sets none", async () => {
      const profile = { template_name: 'cave', _editor: { kind: 'map_section' }, template_value: { appearance: { graphic_defaults: { walls: { entity: { template: 'Lava' } } } } } };
      await open('map', { global: { ...global, define_templates: [...templates, profile] }, map: { template: 'cave' } });
      await click('#k_graphics_elementsToggle');
      await click('#k_graphics_wallsToggle');
      const walls = '[data-param-field="appearance.graphic_defaults.walls.entity"] .graphic-slot-inherited';
      expect(text(walls)).toBe("From this section's profile");
      await choose('snake_head', 'Dragon');
      expect(text(walls)).toBe("From the adventure's general section");
    });
  });

  it('keeps graphics that come from a template as a whole, to clear them', async () => {
    await open('map', { map: { appearance: { template: 'Look' } } });
    expect(summary()).toBe('1 set');
    expect(element.querySelector('app-section-graphics')).toBeNull();
    expect(saved()).toEqual({ template: 'Look' });
    await click('.map-graphics .clear-kept');
    expect(element.querySelector('app-section-graphics')).not.toBeNull();
    expect(saved()).toBeUndefined();
  });

  describe('wall zones', () => {
    it('saves a zone over the first column (Left border)', async () => {
      await open('global');
      await click('#k_graphics_wallsToggle');
      await click('#k_graphics_zone_add');
      expect(element.querySelector('#k_graphics_zone_0_mark')).toBeNull(); // no board in a global section
      await click('#k_graphics_zone_0_x_all');
      await choose('zone_0_entity', 'Ice');
      expect(text('[data-group="walls"] .group-summary')).toBe('1 zone');
      expect(defaultsOf(saved())).toEqual({ walls: { regions: [{ x: 0, entity: { template: 'Ice' } }] } });
    });

    it('cannot be saved without a graphic nor an effect (Zone without a graphic or an effect)', async () => {
      await open('map');
      await click('#k_graphics_wallsToggle');
      await click('#k_graphics_zone_add');
      expect(element.querySelector('.zone-incomplete')).not.toBeNull();
      expect(host.valid).toBe(false);
      await click('#k_graphicsToggle');
      expect(element.querySelector('.zones-warning')).not.toBeNull();
      await click('#k_graphicsToggle');
      await click('#k_graphics_wallsToggle');
      await choose('zone_0_crash', 'Sparks');
      expect(host.valid).toBe(true);
      await click('#k_graphics_zone_add');
      expect(host.valid).toBe(false);
      await click('#k_graphics_zone_1_remove');
      expect(host.valid).toBe(true);
    });

    it('edits its ranges and its order', async () => {
      const regions = [{ x: 1, entity: { template: 'Ice' } }, { y: { from: 2, to: 4 }, entity: { template: 'Lava' } }];
      await open('map', { map: { appearance: { graphic_defaults: { walls: { regions } } } } });
      await click('#k_graphics_wallsToggle');
      expect(element.querySelector<HTMLButtonElement>('#k_graphics_zone_0_up')!.disabled).toBe(true);
      await click('#k_graphics_zone_1_up');
      await type('#k_graphics_zone_0_y_to', '');
      await type('#k_graphics_zone_1_x_to', '3');
      expect(defaultsOf(saved())).toEqual({ walls: { regions: [{ y: { from: 2 }, entity: { template: 'Lava' } }, { x: { from: 1, to: 3 }, entity: { template: 'Ice' } }] } });
    });

    it('starts from a copy of the inherited ones, which stay as they were (Customizing a map)', async () => {
      const regions = [{ x: 0, entity: { template: 'Ice' } }, { x: { from: 3 }, on_player_crash: { template: 'Sparks' } }];
      const appearance = { graphic_defaults: { walls: { regions } } };
      await open('map', { global: { appearance } });
      await click('#k_graphics_wallsToggle');
      expect(Array.from(element.querySelectorAll('.inherited-zone'), zone => zone.textContent!.trim())).toEqual(['column 0, all rows', 'columns 3 to the last, all rows']);
      expect(element.querySelector('.wall-zone')).toBeNull();
      await click('#k_graphics_zone_customize');
      expect(text('.zones-replace')).toBe("These zones replace all those of the adventure's general section.");
      await type('#k_graphics_zone_0_x_to', '1');
      expect(defaultsOf(saved())).toEqual({ walls: { regions: [{ ...regions[0], x: { from: 0, to: 1 } }, regions[1]] } });
      const source = fixture.componentInstance.fallbacks()[0].section;
      expect(asRecord(source.getSnakeParams())['appearance']).toEqual(appearance);
      // emptied, it inherits again
      await click('#k_graphics_zone_1_remove');
      await click('#k_graphics_zone_0_remove');
      expect(element.querySelectorAll('.inherited-zone')).toHaveLength(2);
      expect(saved()).toBeUndefined();
    });

    it("in a template's body also keeps the section that holds it from being saved", async () => {
      const cave = { template_name: 'cave', _editor: { kind: 'map_section' }, template_value: {} };
      await open('map', { map: { define_templates: [cave] } });
      const key = element.querySelector('[id$="_section_graphicsToggle"]')!.id.replace('_graphicsToggle', '');
      await click(`#${key}_graphicsToggle`);
      await click(`#${key}_graphics_wallsToggle`);
      await click(`#${key}_graphics_zone_add`);
      expect(host.valid).toBe(false);
      await click(`#${key}_graphics_zone_0_entity_choose`);
      await click('[data-option="Ice"]');
      expect(host.valid).toBe(true);
      events.next('save');
      expect(section.templates!.definitions[0].value)
        .toEqual({ appearance: { graphic_defaults: { walls: { regions: [{ entity: { template: 'Ice' } }] } } } });
    });
  });

  describe('on the board', () => {
    const cell = (i: number, j: number) => element.querySelectorAll('app-board-grid tr')[i].querySelectorAll('td')[j];
    const fire = (target: EventTarget, name: string) => target.dispatchEvent(new MouseEvent(name, { bubbles: name === 'mousedown' || name === 'mouseup' || name === 'click', cancelable: true }));
    const outlined = () => Array.from(element.querySelectorAll('app-board-grid tr'), row => Array.from(row.querySelectorAll('td'), td => td.classList.contains('zone-cell') ? 'x' : '.').join(''));

    it('marks a zone by dragging and outlines it, without touching the walls (Dragging a rectangle)', async () => {
      await open('map', { map: { walls: grid(5, 7) } });
      await click('#k_graphics_wallsToggle');
      await click('#k_graphics_zone_add');
      await choose('zone_0_entity', 'Ice');
      await click('#k_graphics_zone_0_mark');
      expect(text('.marking-zone strong')).toBe('Marking zone 1');
      expect(text('.marking-place')).toBe('all columns, all rows');
      fire(cell(1, 2), 'mouseenter');
      fire(cell(1, 2), 'mousedown');
      fire(cell(3, 5), 'mouseenter');
      await settle();
      expect(element.querySelectorAll('.preview-zone')).toHaveLength(12);
      fire(document, 'mouseup');
      await settle();
      expect(element.querySelector('.preview-zone')).toBeNull();
      expect(text('.marking-place')).toBe('columns 2 to 5, rows 1 to 3');
      expect(outlined()).toEqual(['.......', '..xxxx.', '..xxxx.', '..xxxx.', '.......']);
      expect(cell(1, 2).className).toContain('zone-top');
      expect(cell(1, 2).className).toContain('zone-left');
      expect(cell(2, 3).className).not.toMatch(/zone-(top|left|right|bottom)/);
      expect(defaultsOf(saved())).toEqual({ walls: { regions: [{ x: { from: 2, to: 5 }, y: { from: 1, to: 3 }, entity: { template: 'Ice' } }] } });
      expect(asRecord(section.getSnakeParams())['walls']).toEqual(grid(5, 7));
      await click('#k_graphics_wallsToggle');
      expect(outlined().join('')).not.toContain('x');
    });

    it('marks one cell with a click, and the walls are drawn as before after that', async () => {
      await open('map', { map: { walls: grid(3, 3) } });
      await click('#k_graphics_wallsToggle');
      await click('#k_graphics_zone_add');
      await click('#k_graphics_zone_0_mark');
      const press = async (i: number, j: number) => {
        ['mouseenter', 'mousedown', 'mouseup', 'click'].forEach(name => fire(cell(i, j), name));
        await settle();
      };
      await press(2, 0);
      // still marking: another click or drag replaces the place
      await press(1, 1);
      expect(outlined()).toEqual(['...', '.x.', '...']);
      await click('#k_stopMarking');
      expect(element.querySelector('.marking-zone')).toBeNull();
      expect(element.querySelector('.wall-cell')).toBeNull();
      await press(0, 2);
      expect(cell(0, 2).classList).toContain('wall-cell');
    });

    it('stops marking when the zone is removed or the changes are cancelled', async () => {
      await open('map', { map: { walls: grid(3, 3) } });
      await click('#k_graphics_wallsToggle');
      for (const leave of [() => click('#k_graphics_zone_0_remove'), async () => { events.next('cancel'); await settle(); }]) {
        await click('#k_graphics_zone_add');
        await click('#k_graphics_zone_0_mark');
        expect(element.querySelector('.marking-zone')).not.toBeNull();
        await leave();
        expect(element.querySelector('.marking-zone')).toBeNull();
      }
    });

    it('warns about a zone left outside a smaller board, and keeps it (Zone outside the board)', async () => {
      const regions = [{ x: { from: 21, to: 22 }, entity: { template: 'Ice' } }];
      await open('map', { map: { walls: grid(15, 25), appearance: { graphic_defaults: { walls: { regions } } } } });
      await click('#k_graphics_wallsToggle');
      expect(element.querySelector('.zone-outside')).toBeNull();
      const width = element.querySelector<HTMLInputElement>('[id^="inputDimensionX"]')!;
      width.value = '20';
      width.dispatchEvent(new Event('input'));
      width.dispatchEvent(new Event('blur'));
      await settle();
      expect(element.querySelector('.zone-outside')).not.toBeNull();
      expect(host.valid).toBe(true);
      expect(defaultsOf(saved())).toEqual({ walls: { regions } });
    });
  });

  describe('what the board shows', () => {
    const cell = (i: number, j: number) => element.querySelectorAll('app-board-grid tr')[i].querySelectorAll('td')[j];
    /** What the picture of a cell was drawn from. */
    const look = (i: number, j: number) => {
      const variable = /var\((--[\w-]+)\)/.exec(cell(i, j).style.backgroundImage)?.[1];
      return variable === undefined ? null : element.querySelector<HTMLElement>('app-board-grid table')!.style.getPropertyValue(variable);
    };
    const sphere = (size: number) => `url("[{'sphere':{'size':${size}}}]")`;
    const own = 'url("walls.entity")';
    beforeEach(() => {
      vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(function (this: HTMLCanvasElement) {
        const preview = stub.previews.find(({ canvas }) => canvas === this);
        return preview === undefined ? stub.defaults.find(({ canvas }) => canvas === this)!.place + (stub.defaults.find(({ canvas }) => canvas === this)!.options.direccion ?? '') : JSON.stringify(preview.definition['animation']).replaceAll('"', "'");
      });
    });
    afterEach(() => vi.restoreAllMocks());

    it("have the game's own look, with one picture for all of them (Walls without a graphic)", async () => {
      await open('map', { map: { walls: walled(150) } });
      expect([look(0, 0), look(7, 9), look(7, 10)]).toEqual([own, own, null]);
      const drawn = stub.defaults.filter(({ place, options }) => place === 'walls.entity' && options.autoReproducir === false);
      expect(drawn).toHaveLength(1);
      expect(drawn[0]).toMatchObject({ destroyed: true, options: { variables: { map_base_color: { red: 0, green: 200, blue: 0 }, map_color_variation: 0 } } });
    });

    it("have the map's colour where their graphic uses the one of each wall (Board of a green map)", async () => {
      const shade = { ...plain('Shade', 'graphic_wall', 14), template_value: { animation: [{ circle: { size: 14, color: '{{cell_generated_color}}' } }] } };
      await open('map', { global: { define_templates: [...templates, shade] }, map: { walls: walled(150), appearance: { graphic_defaults: { walls: { entity: { template: 'Shade' } } } } } });
      const [drawn, ...others] = stub.previews.filter(({ options }) => options.autoReproducir === false && options.tipo === 'wall');
      expect(others).toEqual([]);
      expect(drawn.options.variables).toEqual({ map_base_color: { red: 0, green: 200, blue: 0 }, map_color_variation: 0 });
    });

    it('have the graphic of the last zone over them, else the default one, as it is edited (Walls with graphics)', async () => {
      const regions = [{ x: { from: 0, to: 2 }, entity: { template: 'Ice' } }, { x: 1, entity: { template: 'Lava' } }, { x: 2, on_player_crash: { template: 'Sparks' } }];
      await open('map', { global: { appearance: { graphic_defaults: { walls: { regions } } } }, map: { walls: walled(150) } });
      expect([0, 1, 2, 3].map(j => look(0, j))).toEqual([sphere(11), sphere(12), sphere(11), own]);
      await click('#k_graphics_wallsToggle');
      await choose('walls_entity', 'Lava');
      expect(look(0, 3)).toBe(sphere(12));
      expect(cell(14, 0).style.backgroundImage).toBe('');
    });

    it('appear on a wall as soon as it is drawn, and a mark keeps its colour', async () => {
      await open('map', { map: { walls: grid(15, 20) } });
      const hover = (name: string) => cell(3, 3).dispatchEvent(new MouseEvent(name));
      hover('mouseenter');
      await settle();
      expect(look(3, 3)).toBeNull();
      cell(3, 3).click();
      hover('mouseleave');
      await settle();
      expect(look(3, 3)).toBe(own);
    });

    const picture = (name: string) => `url("${name}")`;

    it('the snake looks away from its body, each piece to the one before, also across an edge (Snake on the board)', async () => {
      const snake = { head: { x: 0, y: 1 }, tail: [{ x: 19, y: 1 }, { x: 19, y: 2 }] };
      await open('map', { map: { walls: grid(15, 20), snake, appearance: { graphic_defaults: { snake: { body: { template: 'Scales' } } } } }, global: { define_templates: [...templates, plain('Scales', 'graphic_snake_body', 31)] } });
      expect([look(1, 0), look(1, 19), look(2, 19)]).toEqual([picture('snake.headright'), sphere(31), sphere(31)]);
      const directions = stub.previews.filter(({ definition }) => JSON.stringify(definition).includes('31')).map(({ options }) => options.direccion);
      expect(directions).toEqual(['up', 'down', 'left', 'right']);
      expect(/body-(\w+)/.exec(cell(1, 19).style.backgroundImage)?.[1]).toBe('right');
      expect(/body-(\w+)/.exec(cell(2, 19).style.backgroundImage)?.[1]).toBe('up');
    });

    it('an enemy has its picture once confirmed, not while it is placed or edited (Enemies on the board)', async () => {
      const enemies = { enemy_definitions: { normal: [{ x: 4, y: 4, direction: 'up' }], erratic: [{ x: 8, y: 4, direction: 'left' }] } };
      await open('map', { map: { walls: grid(15, 20), enemy_details: enemies, appearance: { graphic_defaults: { erratic_enemy: { entity: { template: 'Orc' } } } } } });
      expect([look(4, 4), look(4, 8)]).toEqual([picture('normal_enemy.entityup'), sphere(13)]);
      const walls = fixture.debugElement.query(By.directive(WallsComponent)).componentInstance as WallsComponent;
      walls.changeSelectedTool(eSelectButton.Enemies);
      cell(4, 4).click();
      await settle();
      expect(look(4, 4)).toBeNull();
      expect(cell(4, 4).classList).toContain('enemy-normal');
      walls.enemies.changeDirection(eSelectButton.Down);
      cell(4, 8).click(); // elsewhere: Done
      await settle();
      expect(look(4, 4)).toBe(picture('normal_enemy.entitydown'));
    });

    it('stay grey where the graphic cannot be drawn', async () => {
      await open('map', { map: { walls: walled(150), appearance: { graphic_defaults: { walls: 'brick' } } } });
      expect(look(0, 0)).toBeNull();
      expect(cell(0, 0).classList).toContain('wall-cell');
    });
  });

  describe('fruit list', () => {
    const inView = (seen: boolean) => vi.stubGlobal('IntersectionObserver', class {
      constructor(private readonly tell: (entries: { isIntersecting: boolean }[]) => void) {}
      observe() { this.tell([{ isIntersecting: seen }]); }
      disconnect() { /* nothing */ }
    });
    afterEach(() => vi.unstubAllGlobals());
    const coinOf = (size: number) => ({ animation: [{ sphere: { size } }] });
    const gold = { template_name: 'gold', _editor: { kind: 'fruit_item' }, template_value: { graphic: { entity: coinOf(77) } } };
    const items = [{ x: 0, y: 0 }, { x: 1, y: 0, graphic: { entity: { template: 'Coin' } } }, { x: 2, y: 0, template: 'gold' },
      { x: 3, y: 0, template: 'gold', graphic: { on_eat: { template: 'Sparks' } } }];
    const map = { walls: grid(15, 20), fruit_list: items };
    const rows = () => Array.from(element.querySelectorAll('app-fruit-list-element'), row => {
      const canvas = row.querySelector('app-item-preview canvas');
      const drawn = stub.previews.find(preview => preview.canvas === canvas && !preview.destroyed);
      return canvas === null ? null : canvas.classList.contains('default-graphic') ? 'default' : JSON.stringify(drawn?.definition['animation']);
    });
    const sphere = (size: number) => `[{"sphere":{"size":${size}}}]`;

    it('shows how each item looks: its own, its template, else the default (Look of each item in the list)', async () => {
      inView(true);
      await open('map', { global: { define_templates: [...templates, gold] }, map });
      expect(rows()).toEqual(['default', sphere(15), sphere(77), 'default']);
      expect(stub.previews.every(({ options }) => options.pxCelda === 26)).toBe(true);
    });

    it('follows the default for items, and an edit in the item dialog', async () => {
      inView(true);
      await open('map', { map: { walls: map.walls, fruit_list: items.slice(0, 2) } });
      element.querySelector<HTMLButtonElement>('app-fruit-list-element button[id$="_edit"]')!.click();
      await settle();
      await click('[id$="_graphic_entity_choose"]');
      await click('.modal [data-option="Coin"]');
      expect(rows()).toEqual([sphere(15), sphere(15)]);
      await click('[id$="_graphic_entity_clear"]');
      expect(rows()).toEqual(['default', sphere(15)]);
    });

    it('shows the graphic the global section gives', async () => {
      inView(true);
      await open('map', { global: { appearance: { graphic_defaults: { item: { entity: { template: 'Coin' } } } } }, map: { walls: map.walls, fruit_list: items.slice(0, 1) } });
      expect(rows()).toEqual([sphere(15)]);
    });

    it('draws nothing for the rows out of view', async () => {
      inView(false);
      await open('map', { map });
      expect(rows()).toEqual([null, null, null, null]);
      expect(stub.previews).toHaveLength(0);
    });
  });

  describe('many animated walls', () => {
    const notice = () => text('.animated-walls');

    it('is told without blocking (Animated border on a large board)', async () => {
      await open('map', { map: { walls: walled(150) } });
      expect(notice()).toBeUndefined();
      await click('#k_graphics_wallsToggle');
      await choose('walls_entity', 'Lava');
      expect(notice()).toContain('150 walls');
      expect(host.valid).toBe(true);
      await choose('walls_entity', 'Ice');
      expect(notice()).toBeUndefined();
    });

    it('counts each wall once, with the last zone over it, and inherited graphics too', async () => {
      const regions = [{ entity: { template: 'Lava' } }, { x: { from: 0, to: 4 }, entity: { template: 'Ice' } }];
      await open('map', { global: { appearance: { graphic_defaults: { walls: { entity: { template: 'Lava' }, regions } } } }, map: { walls: walled(150) } });
      expect(notice()).toContain('110 walls');
    });

    it('is not shown for 100', async () => {
      await open('map', { global: { appearance: { graphic_defaults: { walls: { entity: { template: 'Lava' } } } } }, map: { walls: walled(100) } });
      expect(notice()).toBeUndefined();
    });
  });
});
