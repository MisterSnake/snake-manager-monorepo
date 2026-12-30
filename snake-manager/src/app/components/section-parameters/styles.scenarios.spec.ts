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
import { SectionHostControls, SectionParametersComponent, SectionScope } from './section-parameters.component';

const walls = Array.from({ length: 15 }, (_, i) => new Array<number>(20).fill(i === 0 ? 1 : 0));

describe('Background and styles of a section (spec: map-graphic-styles)', () => {
  let fixture: ComponentFixture<SectionParametersComponent>;
  let element: HTMLElement;
  let stub: ReturnType<typeof stubEngine>;
  let events: Subject<SectionCommand>;
  let host: FormGroup<SectionHostControls>;
  let section: SectionParameters;

  async function open(scope: SectionScope, { global = {}, map = {}, supports = true, variables = {} }:
    { global?: JsonObject; map?: JsonObject; supports?: boolean; variables?: object } = {}) {
    stub = stubEngine();
    stub.variables.mockReturnValue({ map_base_color: { red: 0, green: 200, blue: 0 }, ...variables });
    TestBed.configureTestingModule({
      imports: [...testImports],
      providers: [...testProviders, AdventureContext, { provide: EngineLoaderService, useValue: { ...stub.loader, supports: () => Promise.resolve(supports) } }]
    });
    const configuration = { general_configurations: { general: global }, custom_maps: [{ general: map }] };
    TestBed.inject(AdventureContext).update(configuration);
    const adventure = new GlobalAdventure();
    adventure.loadConfiguration(configuration);
    const general = adventure.generalGlobalConfiguration!;
    section = scope === 'global' ? general : adventure.mapList![0].parametersGeneral!;
    const fallbacks = scope === 'global' ? [] : [{ source: "the adventure's general section", section: general }];
    fixture = TestBed.createComponent(SectionParametersComponent);
    element = fixture.nativeElement;
    document.body.append(element);
    events = new Subject<SectionCommand>();
    host = new FormGroup<SectionHostControls>({});
    for (const [name, value] of Object.entries({ section, scope, key: 'k', hostGroup: host, events, fallbacks, mapIndex: scope === 'map' ? 0 : null })) {
      fixture.componentRef.setInput(name, value);
    }
    await settle();
    await click('#k_graphicsToggle');
  }
  afterEach(() => element.remove());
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
  async function type(selector: string, value: string, event = 'input') {
    const input = element.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event(event));
    await settle();
  }
  /** Adds a step to a colour, by the id of the colour. */
  async function addStep(id: string, operation: string) {
    await click(`${id}_step_add`);
    await click(`[id="${id.slice(1)}_step_add"] + .offered [data-step="${operation}"]`);
  }
  const saved = () => { events.next('save'); return asRecord(section.getSnakeParams()); };
  const styles = () => asRecord(saved()['appearance'])['graphic_styles'];
  const summary = () => element.querySelector('.map-graphics .card-summary')!.textContent;
  const text = (selector: string) => element.querySelector(selector)?.textContent?.trim();
  const S = '#k_graphics_styles_';

  describe('background', () => {
    const now = { map_background_base_color: { red: 120, green: 230, blue: 120.4 }, map_background_color_variation: 17 };

    it('starts with the look it has in the saved map (Separating does not change the look)', async () => {
      const base_color = { red: 0, green: 200, blue: 0 };
      await open('map', { map: { base_color }, variables: now });
      expect(element.querySelector('.background-color app-base-color')).toBeNull();
      expect(element.querySelector<HTMLInputElement>('#k_backgroundSame')!.checked).toBe(true);
      expect(element.querySelector<HTMLElement>('.background-sample span')!.style.background).toBe('rgb(120, 230, 120)');
      await click('#k_backgroundSeparate');
      expect(host.dirty).toBe(true);
      expect(Array.from(element.querySelectorAll('.colour-card-title'), title => title.textContent)).toEqual(["Map's colour", 'Background']);
      expect(Array.from(element.querySelectorAll('.colour-card .form-switch .form-check-label'), label => label.textContent)).toEqual(['Colour', 'Variation', 'Colour', 'Variation']);
      expect(saved()).toEqual({ base_color, background_base_color: { red: 120, green: 230, blue: 120 }, background_color_variation: 17 });
    });

    it('has the colours in a group that folds, and says which are set (Group of the colours)', async () => {
      await open('map', { map: { base_color: { red: 0, green: 200, blue: 0 } }, variables: now });
      const group = element.querySelector('[data-group="styles"]')!;
      const fields = group.querySelector<HTMLElement>('.colour-fields')!.parentElement!;
      expect(group.previousElementSibling!.querySelector('[data-group="effects"]')).not.toBeNull();
      expect(group.nextElementSibling).toBeNull();
      expect(fields.hidden).toBe(true);
      expect(text('[data-group="styles"] .group-summary')).toBe("Map's colour");
      await click('#k_graphics_stylesToggle');
      expect(fields.hidden).toBe(false);
      await click('#k_backgroundSeparate');
      expect(text('[data-group="styles"] .group-summary')).toBe("Map's colour, Background colour, Background variation");
      // the styles are below the colours, in the same group
      expect(Array.from(group.querySelectorAll('h6'), title => title.textContent)).toEqual(['Colours', 'Spheres', 'Beveled blocks']);
      await click(S + 'spheres_softness_define');
      expect(text('[data-group="styles"] .group-summary')).toBe("Map's colour, Background colour, Background variation, Spheres");
      // closing it keeps what is not saved
      await click('#k_graphics_stylesToggle');
      expect(saved()).toMatchObject({ background_color_variation: 17 });
    });

    it('keeps the colours while the graphics come from a template', async () => {
      await open('map', { map: { appearance: { template: 'Look' }, color_variation: 5 } });
      expect(text('[data-group="styles"] .group-summary')).toBe("Variation of the map's colour");
      await click('#k_graphics_stylesToggle');
      expect(element.querySelector('.colour-fields')).not.toBeNull();
      expect(element.querySelector('app-graphic-styles')).toBeNull();
    });

    it('is saved apart from the walls, and removed again (Dark background, Back to one colour)', async () => {
      const base_color = { red: 0, green: 200, blue: 0 };
      await open('map', { map: { base_color }, variables: now });
      await click('#k_backgroundSeparate');
      await type('#background_base_color_k', '#000000');
      const patches = () => new Set(Array.from(element.querySelectorAll<HTMLElement>('.background-sample span'), patch => patch.style.background));
      await type('[data-key="background_color_variation"] input[type="range"]', '0');
      expect([...patches()]).toEqual(['rgb(0, 0, 0)']);
      await type('[data-key="background_color_variation"] input[type="range"]', '3');
      expect(patches().size).toBeGreaterThan(1);
      expect(saved()).toEqual({ base_color, background_base_color: { red: 0, green: 0, blue: 0 }, background_color_variation: 3 });
      await click('#k_backgroundSame');
      expect(element.querySelector('.background-color app-base-color')).toBeNull();
      expect(saved()).toEqual({ base_color });
    });

    it('starts at the base colour with an engine that does not tell it', async () => {
      await open('map');
      await click('#k_backgroundSeparate');
      expect(saved()).toEqual({ background_base_color: { red: 0, green: 200, blue: 0 }, background_color_variation: 12 });
    });

    it('says where separate colours are inherited from', async () => {
      await open('map', { global: { background_base_color: { red: 1, green: 2, blue: 3 } } });
      expect(text('label[for="k_backgroundSame"]')).toBe("Inherited from the adventure's general section");
      expect(saved()).toEqual({});
    });

    it('takes calculations, kept until it goes back to the same colours, and comes back on Cancel', async () => {
      const map = { background_base_color: { red: { add: [1, '{{map_current_level}}'] }, green: 2, blue: 3 }, background_color_variation: { add: [4, 5] } };
      await open('map', { map });
      expect(summary()).toBe('2 set');
      await click('#k_backgroundSame');
      expect(summary()).toBe('None set: the game decides');
      events.next('cancel');
      await settle();
      expect(element.querySelector<HTMLInputElement>('#k_backgroundSeparate')!.checked).toBe(true);
      expect(saved()).toEqual(map);
      await click('#k_backgroundSame');
      expect(saved()).toEqual({});
    });
  });

  describe('formulas in the colours of the map', () => {
    const level = '{{map_current_level}}';
    const options = (id: string) => Array.from(element.querySelectorAll(`${id}_source option`), option => option.getAttribute('value'));
    const mapSample = () => element.querySelector<HTMLElement>('.map-sample span')!.style.background;

    it('turns the hue of the base colour by the level (spec: A hue per level)', async () => {
      const base_color = { red: 200, green: 0, blue: 0 };
      await open('global', { global: { base_color }, variables: { map_current_level: 1 } });
      await click('#k_graphics_stylesToggle');
      // it starts from nothing of the map (spec: Base colour)
      expect(element.querySelector('#base_color_k_source')).toBeNull();
      expect(element.querySelector('.sampled-level')).toBeNull();
      await addStep('#base_color_k', 'rotate_hue');
      await type('#base_color_k_step_0_amount_kind', 'multiply', 'change');
      await type('#base_color_k_step_0_amount_t0_type', 'engine', 'change');
      const offered = Array.from(element.querySelectorAll('#base_color_k_step_0_amount_t0_engine option'), option => option.getAttribute('value'));
      expect(offered).toContain('map_current_level');
      expect(offered).not.toContain('map_color_variation');
      await type('#base_color_k_step_0_amount_t0_engine', 'map_current_level', 'change');
      await type('#base_color_k_step_0_amount_t1_number', '30', 'change');
      expect(saved()).toEqual({ base_color: { rotate_hue: { color: base_color, degrees: { multiply: [level, 30] } } } });
      // no map, no level: the sample says which it shows
      expect(text('.sampled-level')).toBe('On level 1');
    });

    it('makes the background from the colour of the map (spec: Dark version)', async () => {
      await open('map', { map: { base_color: { red: 0, green: 200, blue: 0 }, background_base_color: { red: 1, green: 2, blue: 3 } } });
      await click('#k_graphics_stylesToggle');
      const id = '#background_base_color_k';
      expect(options(id)).toEqual(['fixed', 'map']);
      await type(`${id}_source`, 'map', 'change');
      expect(saved()['background_base_color']).toBe('{{map_base_color}}');
      // its channels are only of a fixed colour
      expect(element.querySelector('#background_base_color_channels_k')).toBeNull();
      expect(element.querySelector<HTMLElement>('.background-sample span')!.style.background).toBe('rgb(0, 200, 0)');
      await addStep(id, 'darken');
      await type(`${id}_step_0_slider`, '80');
      expect(saved()['background_base_color']).toEqual({ darken: { color: '{{map_base_color}}', quantity: 80 } });
      expect(element.querySelector<HTMLElement>('.background-sample span')!.style.background).toBe('rgb(0, 40, 0)');
      // it follows the colour of the map before it is saved
      await type('#base_color_k', '#640000');
      expect(element.querySelector<HTMLElement>('.background-sample span')!.style.background).toBe('rgb(20, 0, 0)');
      events.next('cancel');
      await settle();
      expect(element.querySelector<HTMLSelectElement>(`${id}_source`)!.value).toBe('map');
    });

    it('keeps the calculated channels under the steps, and what was not edited as loaded', async () => {
      const map = { base_color: { light: { color: { red: { multiply: [level, 20] }, green: 100 }, quantity: 50 } }, background_base_color: '{{map_base_color}}' };
      await open('map', { map, variables: { map_current_level: 2 } });
      expect(saved()).toEqual(map);
      await click('#k_graphics_stylesToggle');
      expect(text('#base_color_k_steps')).toBe('1 step: Lighten 50 %');
      expect(element.querySelector('#base_color_k_step_0_slider')).toBeNull();
      expect(element.querySelector('#base_color_k')).toBeNull();
      expect(mapSample()).toBe('rgb(148, 178, 128)');
      await click('#base_color_k_steps');
      await type('#base_color_green_k_number', '0', 'change');
      expect(saved()['base_color']).toEqual({ light: { color: { red: { multiply: [level, 20] }, green: 0 }, quantity: 50 } });
    });

    it('follows a formula in the samples and the board before it is saved, the last edit winning (spec: Previews of a formula)', async () => {
      await open('map', { map: { walls, base_color: { red: 0, green: 200, blue: 0 } } });
      await click('#k_graphics_stylesToggle');
      await addStep('#base_color_k', 'darken');
      const board = () => stub.defaults.filter(({ place, options: { autoReproducir } }) => place === 'walls.entity' && autoReproducir === false).at(-1)!.options.variables!;
      expect([mapSample(), board().map_base_color!.green]).toEqual(['rgb(0, 160, 0)', 160]);
      const slider = element.querySelector<HTMLInputElement>('#base_color_k_step_0_slider')!;
      for (const value of ['50', '75']) {
        slider.value = value;
        slider.dispatchEvent(new Event('input'));
        fixture.detectChanges();
      }
      await settle();
      expect([mapSample(), board().map_base_color!.green]).toEqual(['rgb(0, 50, 0)', 50]);
    });
  });

  describe('styles', () => {
    const openStyles = async (...options: Parameters<typeof open>) => {
      await open(...options);
      await click('#k_graphics_stylesToggle');
    };

    /** The walls' settings are in their place, among the elements. */
    const openWalls = async () => {
      await click('#k_graphics_wallsToggle');
      await click('#k_graphics_walls_entity_adjust');
    };

    it('counts the background and a style (Background and a style)', async () => {
      await openStyles('map', { map: { background_base_color: { red: 0, green: 0, blue: 0 }, appearance: { graphic_styles: { spheres: { softness: 60 } } } } });
      expect(summary()).toBe('2 set');
      expect(text('[data-group="styles"] .group-summary')).toBe('Background colour, Spheres');
    });

    it('saves two lights in their order, and the sample shows them (Strange light)', async () => {
      await openStyles('global');
      const lights = S + 'spheres_light_colors';
      await click(lights + '_define');
      await type(lights + '_0_color', '#9600c8');
      await type(lights + '_0_intensity', '10');
      await click(lights + '_add');
      expect(document.activeElement?.id).toBe((lights + '_1_color').slice(1));
      await type(lights + '_1_color', '#00ffff');
      await type(lights + '_1_intensity', '50');
      const light_colors = [{ red: 150, green: 0, blue: 200, intensity: 10 }, { red: 0, green: 255, blue: 255, intensity: 50 }];
      expect(styles()).toEqual({ spheres: { light_colors } });
      const sample = stub.previews.find(({ definition, destroyed }) => !destroyed && JSON.stringify(definition).includes('sphere'))!;
      expect(sample.options.estilos).toEqual({ spheres: { light_colors } });
    });

    it('only lightens unless the light says that it blends (spec: New light, Light saved before)', async () => {
      const saved = { red: 0, green: 160, blue: 60, intensity: 60 };
      await openStyles('map', { map: { appearance: { graphic_styles: { spheres: { light_colors: [saved, { ...saved, blend: 'additive' }] } } } } });
      const lights = S + 'spheres_light_colors';
      const blend = (row: number) => element.querySelector<HTMLSelectElement>(`${lights}_${row}_blend`);
      expect(blend(0)!.selectedOptions[0].textContent!.trim()).toBe('Only lightens');
      expect(blend(1)).toBeNull();
      const list = () => asRecord(asRecord(styles())['spheres'])['light_colors'];
      await type(lights + '_0_intensity', '50');
      expect(list()).toEqual([{ ...saved, intensity: 50 }, { ...saved, blend: 'additive' }]);
      await click(lights + '_1_remove');
      await type(lights + '_0_blend', 'normal', 'change');
      await click(lights + '_add');
      expect(blend(1)!.selectedOptions[0].textContent!.trim()).toBe('Only lightens');
      expect(list()).toEqual([{ ...saved, intensity: 50, blend: 'normal' }, { red: 255, green: 255, blue: 255, intensity: 60 }]);
      await type(lights + '_0_blend', 'screen', 'change');
      expect((list() as unknown[])[0]).toEqual({ ...saved, intensity: 50 });
    });

    it('starts the tints at the usual ones, and the walls at the blocks (Usual bevel, From the blocks)', async () => {
      await openStyles('map');
      await click(S + 'beveled_blocks_bevel_composition_define');
      const usual = [{ direction: 'left', lighten: 10 }, { direction: 'up', lighten: 20 }, { direction: 'right', lighten: -20 }, { direction: 'down', lighten: -30 }];
      expect(styles()).toEqual({ beveled_blocks: { bevel_composition: usual } });
      await click(S + 'beveled_blocks_beveled_proportion_define');
      await type(S + 'beveled_blocks_beveled_proportion', '40');
      expect(element.querySelector('[data-style="walls"]')).toBeNull();
      await openWalls();
      expect(text('.wall-settings [data-setting="beveled_proportion"] .style-inherited')).toBe('40 %, from the beveled blocks');
      await click(S + 'walls_beveled_proportion_define');
      await click(S + 'walls_transparency_define');
      expect(asRecord(styles())['walls']).toEqual({ beveled_proportion: 40, transparency: 0 });
      await click(S + 'walls_transparency_define');
      expect(asRecord(styles())['walls']).toEqual({ beveled_proportion: 40 });
    });

    it('shows what is inherited, and can go back to the usual shading (Inherited, Usual shading in one map)', async () => {
      const spheres = { softness: 70, light_colors: [{ red: 1 }, { green: 1 }] };
      await openStyles('map', { global: { appearance: { graphic_styles: { spheres } } } });
      const inherited = (setting: string) => text(`[data-style="spheres"] [data-setting="${setting}"] .style-inherited`);
      expect(inherited('softness')).toBe("70, from the adventure's general section");
      expect(inherited('light_colors')).toBe("2 lights, from the adventure's general section");
      expect(inherited('degradation_direction')).toBe('The game decides');
      expect(saved()).toEqual({});
      await click(S + 'spheres_light_colors_usual');
      expect(element.querySelector('.entries-empty')).not.toBeNull();
      expect(styles()).toEqual({ spheres: { light_colors: [] } });
    });

    it('turns the arrow with the direction of the light, and marks the usual softness', async () => {
      await openStyles('map');
      await click(S + 'spheres_degradation_direction_define');
      await type(S + 'spheres_degradation_direction', '90');
      expect(element.querySelector<HTMLElement>('.light-arrow i')!.style.transform).toBe('rotate(90deg)');
      await click(S + 'spheres_softness_define');
      expect(element.querySelector('[data-setting="softness"] .slider-mark')).not.toBeNull();
      expect(styles()).toEqual({ spheres: { softness: 40, degradation_direction: 90 } });
    });

    it('shows a value it cannot edit read-only, to clear it (Softness from a variable)', async () => {
      const graphic_styles = { spheres: { softness: '{{map_current_level}}' }, walls: { template: 'Look' } };
      await openStyles('map', { global: { define_templates: [{ template_name: 'Look', template_value: { size: 50 } }] }, map: { appearance: { graphic_styles } } });
      expect(styles()).toEqual(graphic_styles);
      await openWalls();
      // the sample has what the template gives
      expect(stub.defaults.filter(({ destroyed }) => !destroyed).at(-1)!.options.estilos).toEqual({ spheres: { softness: '{{map_current_level}}' }, walls: { size: 50 } });
      await click('[data-setting="softness"] .clear-kept');
      await click('.wall-settings .clear-kept');
      expect(saved()).toEqual({});
    });

    it('lightens a side with a colour, keeping it when the way of mixing changes (Tint that only lightens)', async () => {
      const saved = [{ direction: 'up', color: { red: 0, green: 160, blue: 60 }, intensity: 60 }];
      await openStyles('map', { map: { appearance: { graphic_styles: { beveled_blocks: { bevel_composition: saved } } } } });
      const tints = S + 'beveled_blocks_bevel_composition';
      const kind = () => element.querySelector<HTMLSelectElement>(tints + '_0_kind')!;
      const now = () => asRecord(asRecord(styles())['beveled_blocks'])['bevel_composition'];
      expect(Array.from(kind().options, option => option.textContent)).toEqual(['Lighten or darken', 'Mix with a colour', 'Lighten with a colour']);
      expect(kind().value).toBe('mix');
      await type(tints + '_0_kind', 'screen', 'change');
      expect(now()).toEqual([{ ...saved[0], blend: 'screen' }]);
      expect(kind().value).toBe('screen');
      await type(tints + '_0_kind', 'mix', 'change');
      expect(now()).toEqual(saved);
      await type(tints + '_0_kind', 'lighten', 'change');
      expect(now()).toEqual([{ direction: 'up', lighten: 20 }]);
    });

    it('edits, moves and removes tints, keeping the focus (keyboard)', async () => {
      await openStyles('map');
      const tints = S + 'beveled_blocks_bevel_composition';
      await click(tints + '_define');
      await click(tints + '_1_up');
      expect(document.activeElement?.id).toBe((tints + '_0_down').slice(1));
      await click(tints + '_3_remove');
      expect(document.activeElement?.id).toBe((tints + '_2_remove').slice(1));
      await type(tints + '_0_kind', 'mix', 'change');
      await type(tints + '_0_color', '#ff0000');
      await type(tints + '_1_side', 'down', 'change');
      await type(tints + '_1_lighten', '-255');
      expect(styles()).toEqual({ beveled_blocks: { bevel_composition: [
        { direction: 'up', color: { red: 255, green: 0, blue: 0 }, intensity: 30 }, { direction: 'down', lighten: -255 }, { direction: 'right', lighten: -20 }
      ] } });
    });

    it('adds up to 10 lights, and keeps a longer list and entries it cannot edit', async () => {
      const light_colors = ['{{map_base_color}}', ...Array.from({ length: 11 }, (_, red) => ({ red }))];
      await openStyles('map', { map: { appearance: { graphic_styles: { spheres: { light_colors } } } } });
      const add = () => element.querySelector<HTMLButtonElement>(S + 'spheres_light_colors_add')!;
      expect(add().disabled).toBe(true);
      expect(element.querySelector('[data-row="0"] app-templated-badge')).not.toBeNull();
      expect(styles()).toEqual({ spheres: { light_colors } });
      for (let i = 0; i < 3; i++) {
        await click(S + 'spheres_light_colors_0_remove');
      }
      expect(add().disabled).toBe(false);
    });

    it('keeps the colour of the default wall while a style is edited', async () => {
      await open('map', { variables: { map_color_variation: 55 } });
      await openWalls();
      await click(S + 'walls_size_define');
      const walls = stub.defaults.filter(({ place }) => place === 'walls.entity');
      expect(walls.length).toBeGreaterThan(1);
      expect(walls.every(({ options }) => options.variables?.map_color_variation === 0)).toBe(true);
    });

    it("takes the map's colour in a light, with steps, and shows it (spec: Light in the map's colour)", async () => {
      await openStyles('map');
      const lights = S + 'spheres_light_colors';
      await click(lights + '_define');
      await type(lights + '_0_intensity', '30');
      await type(lights + '_0_color_source', 'map', 'change');
      await addStep(lights + '_0_color', 'light');
      await type(lights + '_0_color_step_0_slider', '50');
      const light = { color: { light: { color: '{{map_base_color}}', quantity: 50 } }, intensity: 30 };
      expect(styles()).toEqual({ spheres: { light_colors: [light] } });
      expect(element.querySelector('.entry-row .result-swatch')!.getAttribute('data-color')).toBe('#80e480');
      expect(stub.previews.filter(({ destroyed }) => !destroyed).some(({ options }) => JSON.stringify(options.estilos ?? {}).includes('"quantity":50'))).toBe(true);
      // the row added is the one focused, not a step of the first
      await click(lights + '_add');
      expect(document.activeElement!.id).toBe(lights.slice(1) + '_1_color');
      // the balls are not of the walls
      expect(Array.from(element.querySelectorAll(lights + '_0_color_source option'), option => option.getAttribute('value'))).toEqual(['fixed', 'map', 'background']);
    });

    it('takes a formula in a tint', async () => {
      await openStyles('map');
      const tints = S + 'beveled_blocks_bevel_composition';
      await click(tints + '_define');
      await type(tints + '_0_kind', 'mix', 'change');
      await type(tints + '_0_color_source', 'background', 'change');
      expect(asRecord(asRecord(styles())['beveled_blocks'])['bevel_composition']).toMatchObject([{ direction: 'left', color: '{{map_background_base_color}}', intensity: 30 }, {}, {}, {}]);
    });

    it('says that samples cannot be shown with an older engine, and goes on editing (Older engine)', async () => {
      await openStyles('map', { supports: false });
      expect(element.querySelector('.samples-unavailable')).not.toBeNull();
      expect(element.querySelector('.style-sample')).toBeNull();
      await openWalls();
      await click(S + 'walls_size_define');
      expect(styles()).toEqual({ walls: { size: 100 } });
    });

    it('can be edited while the default graphics cannot be read', async () => {
      await open('map', { map: { appearance: { graphic_defaults: { template: 'All' } } } });
      expect(Array.from(element.querySelectorAll('.graphics-group'), group => group.getAttribute('data-group'))).toEqual(['styles']);
    });
  });

  describe('in effect', () => {
    const lava = { template_name: 'Lava', _editor: { kind: 'graphic_wall' }, template_value: { animation: [{ sphere: { size: 12 } }] } };
    const light = { light_colors: [{ red: 0, green: 255, blue: 0, intensity: 80 }] };

    it('reach the previews of the section, with those inherited (Coloured light)', async () => {
      const graphic_defaults = { walls: { entity: { template: 'Lava' } } };
      await open('map', {
        global: { define_templates: [lava], appearance: { graphic_styles: { spheres: { ...light, softness: 5 } } } },
        map: { appearance: { graphic_defaults, graphic_styles: { spheres: { softness: 80 } } } }
      });
      await click('#k_graphics_elementsToggle');
      await click('#k_graphics_wallsToggle');
      const estilos = { spheres: { ...light, softness: 80 } };
      expect(stub.previews.filter(({ destroyed }) => !destroyed).map(({ options }) => options.estilos)).toEqual([estilos]);
      expect(stub.defaults.filter(({ destroyed }) => !destroyed).every(({ options }) => JSON.stringify(options.estilos) === JSON.stringify(estilos))).toBe(true);
    });

    it("follow the rule of the profile: the section's own appearance replaces it", async () => {
      const cave = { template_name: 'cave', _editor: { kind: 'map_section' }, template_value: { appearance: { graphic_styles: { walls: { size: 60 } } } } };
      await open('map', { global: { define_templates: [cave] }, map: { template: 'cave' } });
      await click('#k_graphics_wallsToggle');
      await click('#k_graphics_walls_entity_adjust');
      const wall = () => stub.defaults.filter(({ destroyed }) => !destroyed).at(-1)!.options.estilos;
      expect(text('.wall-settings [data-setting="size"] .style-inherited')).toBe("60 %, from this section's profile");
      expect(wall()).toEqual({ walls: { size: 60 } });
      await click(S + 'walls_transparency_define');
      expect(wall()).toEqual({ walls: { transparency: 0 } });
    });

    it('come from the resolved configuration where a template sets the whole appearance', async () => {
      await open('map', { global: { define_templates: [{ template_name: 'Look', template_value: { graphic_styles: { walls: { size: 30 } } } }] }, map: { walls, appearance: { template: 'Look' } } });
      expect(await TestBed.inject(AdventureContext).graphicStyles(0, 'general')).toEqual({ walls: { size: 30 } });
    });

    it('change the default walls of the board at once (Walls with a style)', async () => {
      await open('map', { map: { walls } });
      const board = () => stub.defaults.filter(({ place, options }) => place === 'walls.entity' && options.autoReproducir === false);
      expect(board()).toHaveLength(1);
      await click('#k_graphics_wallsToggle');
      await click('#k_graphics_walls_entity_adjust');
      await click(S + 'walls_beveled_proportion_define');
      await type(S + 'walls_beveled_proportion', '45');
      expect(board().at(-1)!.options.estilos).toEqual({ walls: { beveled_proportion: 45 } });
      const drawn = board().length;
      // something else is edited: no wall is drawn again
      await click('#define_color_variation_k');
      expect(board()).toHaveLength(drawn);
    });
  });

  it("makes the softness a parameter of a map-section template, by the field's own name", async () => {
    const cave = { template_name: 'cave', _editor: { kind: 'map_section' }, template_value: { appearance: { graphic_styles: { spheres: { softness: 60 } } } } };
    await open('map', { map: { define_templates: [cave] } });
    const key = element.querySelector('[id$="_section_graphicsToggle"]')!.id.replace('_graphicsToggle', '');
    await click(`#${key}_graphicsToggle`);
    await click(`#${key}_graphics_stylesToggle`);
    const pick = Array.from(element.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent!.includes('Pick a field in the form'))!;
    pick.click();
    await settle();
    await click(`#${key}_graphics_styles_spheres_softness`);
    expect(element.textContent).toContain('Map graphics › Styles › Spheres › Softness');
  });
});
