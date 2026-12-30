import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { Subject } from 'rxjs';
import { EngineLoaderService } from 'src/app/engine/engine-loader.service';
import schema from 'src/app/engine/snake-engine.schema.json';
import { asRecord } from 'src/app/utils';
import { AdventureContext } from 'src/app/variables/adventure-context';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { AdventureGlobalParameters } from '../../models/adventureGlobalParameters';
import { MapParameters } from '../../models/mapParameters';
import { SectionParameters } from '../../models/sectionParameters';
import { TemplateBodyComponent } from '../template-body/template-body.component';
import { SectionCommand } from './section-context';
import { NUMBER_FIELDS, SectionHostControls, SectionParametersComponent, SectionScope } from './section-parameters.component';

describe('Generation settings in the section editor', () => {
  let fixture: ComponentFixture<SectionParametersComponent>;
  let el: HTMLElement;
  let events: Subject<SectionCommand>;
  let host: FormGroup<SectionHostControls>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SectionParametersComponent, TemplateBodyComponent, ...testImports],
      providers: [...testProviders, AdventureContext, { provide: EngineLoaderService, useValue: { loadConfigurationTools: () => Promise.resolve(null), loadGraphicsTools: () => Promise.resolve(null) } }],
      schemas: testSchemas
    }).compileComponents();
  });

  function create(section: SectionParameters, scope: SectionScope, inputs: Record<string, unknown> = {}) {
    fixture = TestBed.createComponent(SectionParametersComponent);
    el = fixture.nativeElement;
    events = new Subject<SectionCommand>();
    host = new FormGroup<SectionHostControls>({});
    const all = { section, scope, key: 'k', hostGroup: host, events: events.asObservable(), ...inputs };
    Object.entries(all).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
    fixture.detectChanges();
  }

  const loaded = <T extends SectionParameters>(section: T, configuration: unknown): T => {
    section.loadConfiguration(configuration);
    return section;
  };
  const row = (key: string) => el.querySelector<HTMLElement>(`[data-key="${key}"]`);
  const toggle = (key: string) => {
    el.querySelector<HTMLInputElement>(`#define_${key}_k`)!.click();
    fixture.detectChanges();
  };
  function type(selector: string, value: string) {
    const input = el.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }
  const slide = (key: string, value: number) => type(`[data-key="${key}"] input[type="range"]`, String(value));
  const save = () => {
    events.next('save');
    fixture.detectChanges();
  };
  const warning = () => el.querySelector('.appearance-warning')?.textContent ?? null;

  it('offers each index only at its level (spec: Settings by scope)', () => {
    create(new AdventureGlobalParameters(), 'global');
    expect(row('base_difficulty_index')).not.toBeNull();
    expect(row('difficulty_increase_per_level_index')).not.toBeNull();
    expect(row('difficulty_index')).toBeNull();

    create(new MapParameters(), 'map');
    expect(row('base_difficulty_index')).toBeNull();
    expect(row('difficulty_increase_per_level_index')).toBeNull();
    expect(row('difficulty_index')).not.toBeNull();
    expect(row('color_variation')).not.toBeNull();
  });

  it("saves a map's own difficulty index (spec: One map's own budget)", () => {
    const map = new MapParameters();
    create(map, 'map');

    toggle('difficulty_index');
    slide('difficulty_index', 5000);
    save();

    expect(map.getSnakeParams()).toEqual({ difficulty_index: 5000 });
  });

  it.each([[null, 0, 300], [2, 1000, 400], [3, 2000, 500]])(
    'starts the global indexes at what the game uses at difficulty %s', (difficulty, base, increase) => {
      const section = new AdventureGlobalParameters();
      section.difficulty = difficulty;
      create(section, 'global');

      toggle('base_difficulty_index');
      toggle('difficulty_increase_per_level_index');
      save();

      expect(section.generation).toEqual({ base_difficulty_index: base, difficulty_increase_per_level_index: increase });
      expect(section.difficulty).toBe(difficulty);
    });

  it('takes the difficulty of the general section in a device section', () => {
    TestBed.inject(AdventureContext).configuration.set({ general_configurations: { general: { difficulty: 3 } } });
    const section = new AdventureGlobalParameters();
    create(section, 'global', { device: 'mobile' });

    toggle('base_difficulty_index');
    save();

    expect(section.generation).toEqual({ base_difficulty_index: 2000 });
  });

  const slider = (key: string) => el.querySelector<HTMLInputElement>(`[data-key="${key}"] input[type="range"]`)!;

  it('keeps the difficulty level outside "Automatic Map Generation" (spec: Difficulty level apart)', () => {
    create(new AdventureGlobalParameters(), 'global');

    expect(el.querySelector('.number-field[data-key="difficulty"]')).not.toBeNull();
    expect(el.querySelector('.map-generation [data-key="difficulty"]')).toBeNull();
    expect(el.querySelector('select[id^="difficultyMode"]')).toBeNull();
  });

  it('says next to the difficulty that map generation settings may change it (spec: Difficulty notice)', () => {
    create(new AdventureGlobalParameters(), 'global');
    const notice = () => el.querySelector('.difficulty-notice')?.textContent?.trim() ?? null;
    toggle('wall_estimated_difficulty');
    expect(notice()).toBeNull();

    toggle('difficulty');
    expect(notice()).toBe('Some values related to difficulty may have been changed in "Automatic Map Generation".');

    toggle('wall_estimated_difficulty');
    expect(notice()).toBeNull();
  });

  it('marks the levels under the index sliders (spec: Index sliders)', () => {
    create(new AdventureGlobalParameters(), 'global');
    toggle('base_difficulty_index');
    toggle('difficulty_increase_per_level_index');

    expect([slider('base_difficulty_index').max, slider('difficulty_increase_per_level_index').max]).toEqual(['2500', '600']);
    for (const key of ['base_difficulty_index', 'difficulty_increase_per_level_index']) {
      expect([...row(key)!.querySelectorAll('.slider-mark')].map(mark => mark.textContent?.replace('|', ''))).toEqual(['Level 1', 'Level 2', 'Level 3']);
    }
  });

  it("marks the game's value on the estimated difficulty and appearance sliders (spec: Default mark)", () => {
    create(new MapParameters(), 'map');
    toggle('wall_estimated_difficulty');
    toggle('walls_appearance_probability');

    const marks = (key: string) => [...row(key)!.querySelectorAll<HTMLElement>('.slider-mark')];
    expect(marks('wall_estimated_difficulty').map(mark => [mark.textContent?.replace('|', '').trim(), mark.title])).toEqual([['Default', 'Default: 100 %']]);
    expect(marks('walls_appearance_probability').map(mark => mark.title)).toEqual(['Default: 100 %']);
  });

  it('stretches a slider for a larger saved value (spec: Larger saved value)', () => {
    create(loaded(new AdventureGlobalParameters(), { base_difficulty_index: 4000 }), 'global');

    expect([slider('base_difficulty_index').max, slider('base_difficulty_index').value]).toEqual(['4000', '4000']);
  });

  it("edits a map's difficulty index with a slider up to 10000, stretched by a larger saved value (spec: Map's index)", () => {
    create(new MapParameters(), 'map');
    toggle('difficulty_index');
    expect([slider('difficulty_index').min, slider('difficulty_index').max, slider('difficulty_index').value]).toEqual(['0', '10000', '1000']);

    fixture.destroy();
    const map = loaded(new MapParameters(), { difficulty_index: 12345 });
    create(map, 'map');
    expect(slider('difficulty_index').max).toBe('12345');
    save();
    expect(map.getSnakeParams()).toEqual({ difficulty_index: 12345 });
  });

  describe("a map's default difficulty index (spec: Map's default index)", () => {
    const open = (general: object, mapIndex: number, scope: SectionScope = 'map') => {
      const section = loaded(new AdventureGlobalParameters(), general);
      create(new MapParameters(), scope, { mapIndex, fallbacks: [{ source: "the adventure's general section", section }] });
    };
    const shown = () => [slider('difficulty_index').value, slider('difficulty_index').max, row('difficulty_index')!.querySelector('.slider-mark')?.getAttribute('title')];

    it.each([
      ['the first map', {}, 0, '0'],
      ['the third map', {}, 2, '600'],
      ['difficulty 2', { difficulty: 2 }, 1, '1400'],
      ['the global indexes', { difficulty: 2, base_difficulty_index: 500, difficulty_increase_per_level_index: 210 }, 3, '1130'],
      ["the slider's end", { base_difficulty_index: 9700 }, 1, '10000']
    ])('starts at it and marks it: %s', (_, general, mapIndex, value) => {
      open(general, mapIndex);
      toggle('difficulty_index');
      expect(shown()).toEqual([value, '10000', `Default: ${value}`]);
    });

    it('starts at 10000 without a mark when it is larger', () => {
      open({ base_difficulty_index: 9800 }, 1);
      toggle('difficulty_index');
      expect(shown()).toEqual(['10000', '10000', undefined]);
    });

    it('asks the engine when a global index is a calculation', async () => {
      const asked = vi.spyOn(TestBed.inject(AdventureContext), 'graphicVariables')
        .mockResolvedValue({ game_base_difficulty_index: 100, game_difficulty_increase_per_level_index: 450 });
      open({ difficulty_increase_per_level_index: { multiply: ['{{game_chosen_difficulty}}', 450] } }, 2);
      await fixture.whenStable();
      toggle('difficulty_index');

      expect(asked).toHaveBeenCalledWith(2, 'general');
      expect(shown()).toEqual(['1000', '10000', 'Default: 1000']);
    });
  });

  it('saves nothing for settings left off (spec: Untouched)', () => {
    const map = new MapParameters();
    create(map, 'map');
    save();

    expect(map.getSnakeParams()).toBeNull();
    expect(el.querySelector('.map-generation .card-summary')?.textContent).toBe('None set: the game decides');
    expect(row('minimum_wall_percentage')?.textContent).toContain('Not defined: the game decides');
  });

  it('starts a setting at its suggested value and drops one turned off (spec: Turned off again)', () => {
    const map = loaded(new MapParameters(), { minimum_wall_percentage: 20 });
    create(map, 'map');

    toggle('minimum_wall_percentage');
    toggle('minimum_fruit_required');
    save();

    expect(map.getSnakeParams()).toEqual({ minimum_fruit_required: 5 });
  });

  it('edits a percentage with a slider that shows it (spec: Wall cost)', () => {
    const map = new MapParameters();
    create(map, 'map');

    toggle('wall_estimated_difficulty');
    const slider = row('wall_estimated_difficulty')!.querySelector<HTMLInputElement>('input[type="range"]')!;
    expect([slider.min, slider.max, slider.step, slider.value]).toEqual(['50', '200', '', '100']);
    slide('wall_estimated_difficulty', 150);
    save();

    expect(row('wall_estimated_difficulty')!.querySelector('.number-value')?.textContent).toBe('150 %');
    expect(map.getSnakeParams()).toEqual({ wall_estimated_difficulty: 150 });
  });

  it.each([['25', 'The maximum is 20'], ['0', 'The minimum is 1'], ['2.5', 'Enter a whole number']])(
    'marks %s as a minimum of fruits (spec: Out of range)', (value, message) => {
      create(new MapParameters(), 'map');
      toggle('minimum_fruit_required');
      type('#minimum_fruit_required_k', value);

      expect(row('minimum_fruit_required')!.querySelector('.number-error')?.textContent).toBe(message);
      expect(host.valid).toBe(false);

      toggle('minimum_fruit_required');
      expect(host.valid).toBe(true);
    });

  it('has the limits of the engine schema', () => {
    const properties = { ...schema.$defs.shared_section.properties, ...schema.$defs.global_section.properties, ...schema.$defs.map_section.properties };
    for (const field of NUMBER_FIELDS.filter(f => f.part !== undefined)) {
      const written = asRecord((asRecord(asRecord(properties)[field.key])['anyOf'] as unknown[])[0]);
      expect([field.min, field.max], field.key).toEqual([written['minimum'], written['maximum'] ?? null]);
    }
  });

  it('keeps the colour settings in their own card, each card counting its own', () => {
    create(loaded(new MapParameters(), { difficulty_index: 100, color_variation: 10, base_color: { red: 1 } }), 'map');

    const graphics = el.querySelector('.map-graphics')!;
    expect(graphics.querySelector('#define_base_color_k')).not.toBeNull();
    expect(graphics.querySelector('[data-key="color_variation"]')).not.toBeNull();
    expect(graphics.querySelector('.card-summary')?.textContent).toBe('2 set');
    expect(el.querySelector('.map-generation .card-summary')?.textContent).toBe('1 set');
    expect(el.querySelector('.map-generation [data-key="color_variation"]')).toBeNull();
  });

  describe('base colour', () => {
    const picker = () => el.querySelector<HTMLInputElement>('#base_color_k')!;
    const defineColor = () => {
      el.querySelector<HTMLInputElement>('#define_base_color_k')!.click();
      fixture.detectChanges();
    };

    it('saves the picked colour (spec: Picking a colour)', () => {
      const map = new MapParameters();
      create(map, 'map');

      defineColor();
      expect(picker().value).toBe('#969696');
      type('#base_color_k', '#8040c0');
      save();

      expect(map.getSnakeParams()).toEqual({ base_color: { red: 128, green: 64, blue: 192 } });
    });

    it('shows a missing channel as 0 and keeps the colour until edited (spec: Missing channel)', () => {
      const map = loaded(new MapParameters(), { base_color: { red: 200 } });
      create(map, 'map');

      expect(picker().value).toBe('#c80000');
      save();
      expect(map.getSnakeParams()).toEqual({ base_color: { red: 200 } });

      defineColor();
      save();
      expect(map.getSnakeParams()).toBeNull();
    });
  });

  describe('base colour channels', () => {
    const change = (id: string, value: string) => {
      const control = el.querySelector<HTMLSelectElement | HTMLInputElement>('#' + id)!;
      control.value = value;
      control.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };

    it('edits a channel as a number and keeps the picker', () => {
      const map = loaded(new MapParameters(), { base_color: { red: 10, green: 20, blue: 30 } });
      create(map, 'map');

      change('base_color_green_k_number', '300');
      save();

      expect(map.getSnakeParams()).toEqual({ base_color: { red: 10, green: 255, blue: 30 } });
      expect(el.querySelector('#base_color_k')).not.toBeNull();
    });

    it('saves a calculation in a channel and puts the picker away', () => {
      const map = loaded(new MapParameters(), { base_color: { red: 10, green: 20, blue: 30 } });
      create(map, 'map');

      const channels = el.querySelector<HTMLElement>('.base-color-channels')!;
      expect(channels.hidden).toBe(true);
      el.querySelector<HTMLButtonElement>('.channels-toggle')!.click();
      fixture.detectChanges();
      expect(channels.hidden).toBe(false);
      change('base_color_red_k_kind', 'add');
      change('base_color_red_k_t0_type', 'engine');
      change('base_color_red_k_t0_engine', 'game_chosen_difficulty');
      save();

      expect(map.getSnakeParams()).toEqual({ base_color: { red: { add: ['{{game_chosen_difficulty}}', 0] }, green: 20, blue: 30 } });
      expect(el.querySelector('#base_color_k')).toBeNull();

      change('base_color_red_k_kind', 'number');
      save();
      expect(map.getSnakeParams()).toEqual({ base_color: { red: 0, green: 20, blue: 30 } });
    });

    it('loads a calculated channel editable and saves it unchanged', () => {
      const color = { red: { multiply: ['{{game_chosen_difficulty}}', 2] }, green: 20 };
      const map = loaded(new MapParameters(), { base_color: color });
      create(map, 'map');

      expect(el.querySelector('#base_color_red_k_kind')).not.toBeNull();
      save();
      expect(map.getSnakeParams()).toEqual({ base_color: color });
    });
  });

  describe('appearance percentages at 0', () => {
    const KEYS = ['walls', 'normal_enemy', 'random_enemy', 'necessary_fruit'].map(kind => `${kind}_appearance_probability`);
    const zero = (keys: string[]) => Object.fromEntries(keys.map(key => [key, 0]));
    const saved = (configuration: object) => TestBed.inject(AdventureContext).configuration.set(configuration);

    it('warns next to the sliders and cannot be saved while the four are 0 (spec: All at zero in one section)', () => {
      saved({ custom_maps: [{}, {}] });
      create(new MapParameters(), 'map', { mapIndex: 1 });
      el.querySelector<HTMLButtonElement>('#k_generationToggle')!.click();
      for (const key of KEYS) {
        toggle(key);
        slide(key, 0);
      }
      expect(el.querySelector('.map-generation .appearance-warning')?.textContent)
        .toContain('Cannot save: in map 2 (desktop and mobile), the four appearance percentages are 0');
      expect(el.querySelectorAll('.appearance-warning')).toHaveLength(1);
      expect(host.valid).toBe(false);

      slide(KEYS[0], 1);
      expect(warning()).toBeNull();
      expect(host.valid).toBe(true);
    });

    it('blocks a global section that would complete the zeros of a map (spec: Zero across sections)', () => {
      saved({ custom_maps: [{}, { general: zero(KEYS.slice(2)) }] });
      create(new AdventureGlobalParameters(), 'global');
      for (const key of KEYS.slice(0, 2)) {
        toggle(key);
        slide(key, 0);
      }

      expect(warning()).toContain('in map 2 (desktop and mobile)');
      expect(host.valid).toBe(false);
    });

    it('does not block a section that sets none of them', () => {
      saved({ general_configurations: { general: zero(KEYS) }, custom_maps: [{}] });
      create(new MapParameters(), 'map', { mapIndex: 0 });

      expect(warning()).toBeNull();
      expect(host.valid).toBe(true);
    });
  });

  it("starts the snake size slider at the game's default, and marks it", () => {
    create(new AdventureGlobalParameters(), 'global');
    toggle('snake_size');

    const size = row('snake_size')!;
    expect(size.querySelector<HTMLInputElement>('input[type="range"]')!.value).toBe('3');
    expect(size.querySelector('.slider-mark')?.getAttribute('title')).toBe('Default: 3');
  });

  it('ends the snake size slider at 10, and keeps a larger saved size', () => {
    const slider = () => row('snake_size')!.querySelector<HTMLInputElement>('input[type="range"]')!;
    create(new AdventureGlobalParameters(), 'global');
    toggle('snake_size');
    expect(slider().max).toBe('10');

    fixture.destroy();
    create(loaded(new AdventureGlobalParameters(), { snake: { size: 25 } }), 'global');
    expect([slider().max, slider().value]).toEqual(['25', '25']);
  });

  it('restores a slider and its switch on cancel', () => {
    create(loaded(new AdventureGlobalParameters(), { game_speed: 10 }), 'global');
    const value = () => row('game_speed')!.querySelector<HTMLInputElement>('input[type="range"]')?.value;

    slide('game_speed', 15);
    expect(value()).toBe('15');
    events.next('cancel');
    fixture.detectChanges();
    expect(value()).toBe('10');

    toggle('lives');
    events.next('cancel');
    fixture.detectChanges();
    expect(row('lives')!.querySelector('input[type="range"]')).toBeNull();
  });

  it('marks the default of every slider the game has one for', () => {
    create(new AdventureGlobalParameters(), 'global');
    const title = (key: string) => row(key)!.querySelector('.slider-mark')?.getAttribute('title');
    const value = (key: string) => row(key)!.querySelector<HTMLInputElement>('input[type="range"]')!.value;
    for (const key of ['finish_game_when', 'difficulty', 'lives', 'game_speed', 'minimum_wall_percentage']) {
      toggle(key);
    }

    expect(title('finish_game_when')).toBe('Default: 20');
    expect(title('difficulty')).toBe('Default: 1');
    expect(title('lives')).toBe('Default: 5');
    expect(title('game_speed')).toBe('Default: 21 on a computer, 20 on mobile');
    expect(title('minimum_wall_percentage')).toBe('Default: 6 %');
    expect([value('finish_game_when'), value('difficulty'), value('lives'), value('game_speed')]).toEqual(['20', '1', '5', '21']);

    slide('difficulty', 3);
    expect(title('lives')).toBe('Default: 3');
  });

  it('marks the default speed of the device', () => {
    create(new MapParameters(), 'map', { device: 'mobile' });
    toggle('game_speed');

    expect(row('game_speed')!.querySelector('.slider-mark')?.getAttribute('title')).toBe('Default: 20');
  });

  describe('variables and calculations', () => {
    const level = '{{map_current_level}}';
    const triple = { multiply: [level, 3] };
    const byId = <T extends HTMLElement>(id: string) => {
      const found = el.querySelector<T>('#' + id);
      if (found === null) {
        throw new Error(`#${id} not found`);
      }
      return found;
    };
    function change(id: string, value: string) {
      const control = byId<HTMLSelectElement | HTMLInputElement>(id);
      control.value = value;
      control.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    }
    /** Chooses a calculation and puts the variable in its first term. */
    function variable(id: string, name: string) {
      change(`${id}_kind`, 'add');
      change(`${id}_t0_type`, 'engine');
      change(`${id}_t0_engine`, name);
    }
    const sum = (first: string, second: number) => ({ add: [first, second] });

    it('saves a variable inside a calculation as the fruits required (spec: Variable)', () => {
      const section = loaded(new AdventureGlobalParameters(), { fruit_required: 7 });
      create(section, 'global');

      variable('k_fruitRequired_fixed', 'map_current_level');
      save();

      expect(section.getSnakeParams()).toEqual({ fruit_required: sum(level, 0) });
    });

    it('shows the Save button after an operation is built in the fruits required', () => {
      create(loaded(new MapParameters(), { fruit_required: 7 }), 'map');
      host.markAsPristine();
      host.markAsPristine();

      change('k_fruitRequired_fixed_kind', 'clamp');
      expect([host.dirty, host.valid]).toEqual([true, true]);
      host.markAsPristine();
      change('k_fruitRequired_fixed_t0_type', 'if');
      expect([host.dirty, host.valid]).toEqual([true, true]);
      host.markAsPristine();
      change('k_fruitRequired_fixed_t0_t0_number', '28');
      expect([host.dirty, host.valid]).toEqual([true, true]);
    });

    it('rescales the game speed by the level (spec: Game speed by level)', () => {
      const section = loaded(new MapParameters(), { game_speed: 10 });
      create(section, 'map');

      change('game_speed_k_kind', 'map_range');
      change('game_speed_k_t0_type', 'engine');
      change('game_speed_k_t0_engine', 'map_current_level');
      change('game_speed_k_t1_number', '1');
      change('game_speed_k_t2_number', '10');
      change('game_speed_k_t3_number', '18');
      change('game_speed_k_t4_number', '28');
      save();

      expect(section.getSnakeParams()).toEqual({ game_speed: { map_range: { value: level, from: [1, 10], to: [18, 28] } } });
    });

    it('sets the game speed by device and does not offer the board size there (spec: Speed by device)', () => {
      const section = loaded(new AdventureGlobalParameters(), { game_speed: 21 });
      create(section, 'global');

      change('game_speed_k_kind', 'if');
      change('game_speed_k_t0_number', '28');
      change('game_speed_k_t1_number', '21');
      save();
      expect(section.getSnakeParams()).toEqual({ game_speed: { if: { when: '{{game_is_mobile}}', then: 28, else: 21 } } });

      change('game_speed_k_kind', 'add');
      change('game_speed_k_t0_type', 'engine');
      const names = Array.from(byId<HTMLSelectElement>('game_speed_k_t0_engine').options, option => option.textContent?.trim());
      expect(names).toContain('Map level');
      expect(names).not.toContain('Board width');
    });

    it('saves a number in one bound and a calculation in the other (spec: Bounds of an amount)', () => {
      const section = loaded(new AdventureGlobalParameters(), { fruit_required: { min: 5, max: 9 } });
      create(section, 'global');

      change('k_fruitRequired_max_kind', 'multiply');
      change('k_fruitRequired_max_t0_type', 'engine');
      change('k_fruitRequired_max_t0_engine', 'map_current_level');
      change('k_fruitRequired_max_t1_number', '3');
      save();

      expect(section.getSnakeParams()).toEqual({ fruit_required: { min: 5, max: triple } });
    });

    it('puts the calculation in place of the slider, which returns for a number (spec: Setting with a slider)', () => {
      const section = loaded(new MapParameters(), { color_variation: 40 });
      create(section, 'map');
      const slider = () => row('color_variation')!.querySelector('input[type="range"]');

      variable('color_variation_k', 'map_current_level');
      expect(slider()).toBeNull();
      save();
      expect(section.getSnakeParams()).toEqual({ color_variation: sum(level, 0) });

      change('color_variation_k_kind', 'number');
      expect(slider()).not.toBeNull();
      save();
      expect(typeof asRecord(section.getSnakeParams())['color_variation']).toBe('number');
    });

    it('saves a calculation in the difficulty increase per level, and only there in its card', () => {
      const section = loaded(new AdventureGlobalParameters(), { difficulty_increase_per_level_index: 300, base_difficulty_index: 0 });
      create(section, 'global');

      expect(el.querySelector('#base_difficulty_index_k_kind')).toBeNull();
      variable('difficulty_increase_per_level_index_k', 'game_chosen_difficulty');
      save();

      expect(section.getSnakeParams()).toEqual({
        difficulty_increase_per_level_index: sum('{{game_chosen_difficulty}}', 0), base_difficulty_index: 0
      });
    });

    it('saves a calculation with a variable in the colour variation', () => {
      const section = loaded(new AdventureGlobalParameters(), { color_variation: 5 });
      create(section, 'global');

      variable('color_variation_k', 'game_chosen_difficulty');
      save();
      expect(section.getSnakeParams()).toEqual({ color_variation: sum('{{game_chosen_difficulty}}', 0) });
    });

    it('loads variables and calculations editable, and saves them unchanged', () => {
      const kept = {
        color_variation: level, fruit_required: triple, dimensions: { size_x: level, size_y: 20 }, lives: 2,
        limit_item_quantity: level, enemy_details: { quantities: { normal: level, erratic: { min: 1, max: level } } }
      };
      const section = loaded(new AdventureGlobalParameters(), kept);
      create(section, 'global');

      expect(el.querySelector('.clear-kept')).toBeNull();
      expect(el.textContent).toContain('Map level × 3');
      expect(byId<HTMLSelectElement>('color_variation_k_kind').value).toBe('variable');
      expect(el.querySelector('#color_variation_k_engine')).toBeNull();
      slide('lives', 4);
      save();

      expect(section.getSnakeParams()).toEqual({ ...kept, lives: 4 });
    });

    it('saves a board size, an item limit and enemy amounts that are variables', () => {
      const section = loaded(new AdventureGlobalParameters(), {
        dimensions: { size_x: 30, size_y: 20 }, limit_item_quantity: 5, enemy_details: { quantities: { normal: 2 } }
      });
      create(section, 'global');

      variable('dimension_x_k', 'map_current_level');
      variable('itemLimitMaximum_k_itemLimit', 'map_current_level');
      const enemy = el.querySelector<HTMLSelectElement>('app-enemy-quantities .value-kind')!.id.replace(/_kind$/, '');
      variable(enemy, 'map_current_level');
      save();

      expect(section.getSnakeParams()).toEqual({
        dimensions: { size_x: sum(level, 0), size_y: 20 }, limit_item_quantity: sum(level, 0), enemy_details: { quantities: { normal: sum(level, 0) } }
      });
    });

    it('drops a variable on cancel, and with the field switched off', () => {
      const section = loaded(new AdventureGlobalParameters(), { color_variation: level, fruit_required: 7 });
      create(section, 'global');

      variable('k_fruitRequired_fixed', 'game_chosen_difficulty');
      events.next('cancel');
      fixture.detectChanges();
      expect(byId<HTMLSelectElement>('k_fruitRequired_fixed_kind').value).toBe('number');

      toggle('color_variation');
      save();
      expect(section.getSnakeParams()).toEqual({ fruit_required: 7 });
    });

    it('takes only numbers for maps to complete, lives, difficulty and the automatic generation', () => {
      create(loaded(new AdventureGlobalParameters(), {
        finish_game_when: { quantity_maps: 5 }, lives: 2, game_speed: 10, difficulty: 2,
        base_difficulty_index: 10, minimum_wall_percentage: 1, wall_estimated_difficulty: 90, walls_appearance_probability: 100
      }), 'global');

      for (const key of ['finish_game_when', 'lives', 'difficulty', 'base_difficulty_index', 'minimum_wall_percentage',
        'wall_estimated_difficulty', 'walls_appearance_probability']) {
        expect(row(key) ?? el.querySelector(`#define_${key}_k`)).not.toBeNull();
        expect(el.querySelector(`#${key}_k_kind`)).toBeNull();
      }
    });

    it('keeps a variable loaded in a number-only field until it is cleared', () => {
      const kept = { finish_game_when: { quantity_maps: level }, lives: level, difficulty: level, base_difficulty_index: level };
      const section = loaded(new AdventureGlobalParameters(), kept);
      create(section, 'global');

      expect(el.querySelectorAll('.clear-kept')).toHaveLength(4);
      save();
      expect(section.getSnakeParams()).toEqual(kept);

      el.querySelectorAll<HTMLButtonElement>('.clear-kept').forEach(button => button.click());
      fixture.detectChanges();
      save();
      expect(section.getSnakeParams()).toBeNull();
    });

    it('shows a value set by a template read-only', () => {
      create(loaded(new MapParameters(), { game_speed: { template: 'fast' } }), 'map');

      expect(row('game_speed')!.querySelector('.templated-badge')).not.toBeNull();
      expect(row('game_speed')!.querySelector('.value-kind')).toBeNull();
    });
  });

  it('saves a setting in a map-section template', () => {
    const body = TestBed.createComponent(TemplateBodyComponent);
    el = body.nativeElement;
    body.componentRef.setInput('body', { kind: 'map_section', value: {} });
    body.componentRef.setInput('key', 't');
    const values: unknown[] = [];
    body.componentInstance.valueChange.subscribe(value => values.push(value));
    body.detectChanges();

    el.querySelector<HTMLInputElement>('#define_color_variation_t_section')!.click();
    body.detectChanges();
    el.querySelector<HTMLButtonElement>('#t_applySection')!.click();

    expect(values.at(-1)).toEqual({ color_variation: 55 });
  });
});
