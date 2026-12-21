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
import { NUMBER_FIELDS, SectionHostControls, SectionParametersComponent, SectionScope } from './section-parameters.component';

describe('Generation settings in the section editor', () => {
  let fixture: ComponentFixture<SectionParametersComponent>;
  let el: HTMLElement;
  let events: Subject<boolean>;
  let host: FormGroup<SectionHostControls>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SectionParametersComponent, TemplateBodyComponent, ...testImports],
      providers: [...testProviders, AdventureContext, { provide: EngineLoaderService, useValue: { loadConfigurationTools: () => Promise.resolve(null) } }],
      schemas: testSchemas
    }).compileComponents();
  });

  function create(section: SectionParameters, scope: SectionScope, inputs: Record<string, unknown> = {}) {
    fixture = TestBed.createComponent(SectionParametersComponent);
    el = fixture.nativeElement;
    events = new Subject<boolean>();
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
    events.next(true);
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
    type('#difficulty_index_k', '5000');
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

  it('keeps the difficulty level outside "Map generation" (spec: Difficulty level apart)', () => {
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
    expect(notice()).toBe('Some values related to difficulty may have been changed in "Map generation".');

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

  describe('calculated values', () => {
    const fruitRequired = { multiply: ['{{map_current_level}}', 3] };

    it('shows the calculation read-only and saves it unchanged (spec: Fruits by level)', () => {
      const section = loaded(new AdventureGlobalParameters(), { fruit_required: fruitRequired, game_speed: '{{map_speed}}', lives: 2 });
      create(section, 'global');

      expect(el.textContent).toContain('Set by a calculation: map_current_level × 3');
      expect(row('game_speed')!.textContent).toContain('Set by a calculation: map_speed');
      slide('lives', 4);
      save();

      expect(section.getSnakeParams()).toEqual({ fruit_required: fruitRequired, game_speed: '{{map_speed}}', lives: 4 });
    });

    it('leaves a cleared field not defined once saved, and keeps it on cancel', () => {
      const kept = {
        game_speed: '{{map_speed}}', fruit_required: fruitRequired, dimensions: { size_x: '{{map_current_level}}', size_y: 20 },
        limit_item_quantity: '{{map_current_level}}', base_color: { red: '{{map_color_variation}}' },
        enemy_details: { quantities: { normal: '{{map_current_level}}' } }
      };
      const section = loaded(new AdventureGlobalParameters(), kept);
      create(section, 'global');
      const clearAll = () => {
        el.querySelectorAll<HTMLButtonElement>('.clear-kept').forEach(button => button.click());
        fixture.detectChanges();
      };
      expect(el.querySelectorAll('.clear-kept')).toHaveLength(6);

      clearAll();
      expect(el.querySelectorAll('.clear-kept')).toHaveLength(0);
      events.next(false);
      fixture.detectChanges();
      expect(el.querySelectorAll('.clear-kept')).toHaveLength(6);
      expect(section.getSnakeParams()).toEqual(kept);

      clearAll();
      save();
      expect(section.getSnakeParams()).toEqual({ enemy_details: { quantities: {} } });
    });

    it('offers no Clear for a template', () => {
      create(loaded(new MapParameters(), { game_speed: { template: 'fast' } }), 'map');

      expect(row('game_speed')!.querySelector('.templated-badge')).not.toBeNull();
      expect(el.querySelector('.clear-kept')).toBeNull();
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
