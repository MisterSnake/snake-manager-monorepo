import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EngineLoaderService } from 'src/app/engine/engine-loader.service';
import { FormGroup } from '@angular/forms';
import { Subject } from 'rxjs';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { AdventureGlobalParameters } from '../../models/adventureGlobalParameters';
import { MapParameters } from '../../models/mapParameters';
import { SectionParameters } from '../../models/sectionParameters';
import { SectionHostControls, SectionParametersComponent, SectionScope } from './section-parameters.component';
import { AdventureContext } from '../../variables/adventure-context';
import { By } from '@angular/platform-browser';
import { WallsComponent } from '../walls/walls.component';
import { SectionCommand, SectionFallback } from './section-context';

describe('SectionParametersComponent', () => {
  let fixture: ComponentFixture<SectionParametersComponent>;
  let el: HTMLElement;
  let events: Subject<SectionCommand>;
  let host: FormGroup<SectionHostControls>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SectionParametersComponent, ...testImports],
      providers: [...testProviders, AdventureContext, { provide: EngineLoaderService, useValue: { loadGraphicsTools: () => Promise.resolve(null), loadConfigurationTools: () => Promise.resolve(null) } }],
      schemas: testSchemas
    }).compileComponents();
  });

  function create(section: SectionParameters, scope: SectionScope, fallbacks: SectionFallback[] = []) {
    fixture = TestBed.createComponent(SectionParametersComponent);
    el = fixture.nativeElement;
    events = new Subject<SectionCommand>();
    host = new FormGroup<SectionHostControls>({});
    fixture.componentRef.setInput('section', section);
    fixture.componentRef.setInput('scope', scope);
    fixture.componentRef.setInput('key', 'k');
    fixture.componentRef.setInput('hostGroup', host);
    fixture.componentRef.setInput('events', events.asObservable());
    fixture.componentRef.setInput('fallbacks', fallbacks);
    fixture.detectChanges();
  }

  const numberFields = () => Array.from(el.querySelectorAll<HTMLElement>('.number-field')).map(row => row.dataset['key']);

  it('offers the game-only fields and the dimensions in a global section, and no board', () => {
    create(new AdventureGlobalParameters(), 'global');

    expect(numberFields()).toEqual(['finish_game_when', 'lives', 'game_speed', 'snake_size', 'difficulty']);
    expect(el.querySelector('.dimensions-field')).not.toBeNull();
    expect(el.querySelector('#defineFruitRequiredCheckbox_k')).not.toBeNull();
    expect(el.querySelector('app-enemy-quantities')).not.toBeNull();
    expect(el.querySelector('app-on-die-parameters')).not.toBeNull();
    expect(el.querySelector('app-board')).toBeNull();
    expect(host.contains('section')).toBe(true);
  });

  it('saves lives set in the global general section (spec: Setting lives)', () => {
    const section = new AdventureGlobalParameters();
    create(section, 'global');

    el.querySelector<HTMLInputElement>('#define_lives_k')!.click();
    fixture.detectChanges();
    const slider = el.querySelector<HTMLInputElement>('[data-key="lives"] input[type="range"]')!;
    slider.value = '3';
    slider.dispatchEvent(new Event('input'));
    events.next('save');

    expect(section.getSnakeParams()).toEqual({ lives: 3 });
  });

  it('offers no lives in a map section (spec: Not offered per map)', () => {
    create(new MapParameters(), 'map');

    expect(el.querySelector('[data-key="lives"]')).toBeNull();
    expect(el.querySelector('#define_lives_k')).toBeNull();
  });

  describe('snake size with a snake drawn on the board', () => {
    const grid = () => Array.from({ length: 5 }, () => [0, 0, 0, 0, 0]);
    const drawnMap = () => {
      const map = new MapParameters();
      map.loadConfiguration({ walls: grid(), snake: { head: { x: 1, y: 1, direction: 'left' }, tail: [{ x: 3 }], size: 6 } });
      return map;
    };
    const sizeRow = () => el.querySelector<HTMLElement>('[data-key="snake_size"]')!;

    it('shows the drawn length instead of the size, and keeps the size saved there', () => {
      const map = drawnMap();
      create(map, 'map');

      expect(sizeRow().querySelector('.drawn-snake-length')?.textContent).toBe('3');
      expect(sizeRow().textContent).toContain('as drawn on the board');
      expect(sizeRow().querySelector('#define_snake_size_k')).toBeNull();
      events.next('save');
      expect(map.getSnakeParams()).toEqual(expect.objectContaining({ snake: expect.objectContaining({ size: 6 }) }));
    });

    it('offers the size again once the snake is removed from the board', () => {
      create(drawnMap(), 'map');

      fixture.debugElement.query(By.directive(WallsComponent)).componentInstance.removeSnake();
      fixture.detectChanges();

      expect(sizeRow().querySelector('.drawn-snake-length')).toBeNull();
      expect(sizeRow().querySelector('#define_snake_size_k')).not.toBeNull();
    });

    it('in a device section, follows the snake drawn on the map\'s general board', () => {
      const device = new MapParameters();
      device.loadConfiguration({ snake: { size: 8 } });
      create(device, 'map', [{ source: "the map's general section", section: drawnMap() }]);

      expect(sizeRow().querySelector('.drawn-snake-length')?.textContent).toBe('3');
      expect(sizeRow().textContent).toContain("as drawn in the map's general section");
    });

    it('offers the size in a global section, where no snake is drawn', () => {
      create(new AdventureGlobalParameters(), 'global');

      expect(sizeRow().querySelector('#define_snake_size_k')).not.toBeNull();
    });
  });

  it('offers the board in a map section, and no difficulty, end of game or separate dimensions (spec: Map without difficulty)', () => {
    create(new MapParameters(), 'map');

    expect(numberFields()).toEqual(['game_speed', 'snake_size']);
    expect(el.querySelector('.dimensions-field')).toBeNull();
    expect(el.querySelector('#defineFruitRequiredCheckbox_k')).not.toBeNull();
    expect(el.querySelector('app-board')).not.toBeNull();
  });

  it('saves two strategies added to a map in order, and drops unsaved ones on cancel (spec: Map default)', () => {
    const section = new MapParameters();
    create(section, 'map');
    const click = (id: string) => { el.querySelector<HTMLElement>('#' + id)!.click(); fixture.detectChanges(); };

    click('k_fail_addSearch');
    click('k_fail_addGiveUp');
    expect(host.dirty).toBe(true);
    events.next('save');
    expect(section.getSnakeParams()).toEqual({ default_strategy_item_fail: [{ expand: false }, { ignore: true }] });

    click('k_fail_addGiveUp');
    events.next('cancel');
    fixture.detectChanges();
    expect(el.querySelectorAll('.fail-strategy').length).toBe(2);
    events.next('save');
    expect(section.getSnakeParams()).toEqual({ default_strategy_item_fail: [{ expand: false }, { ignore: true }] });
  });

  it('marks a margin the game would reject and still saves the draft (spec: Invalid value)', () => {
    const section = new MapParameters();
    section.loadConfiguration({ default_strategy_item_fail: { retry: 2, margin: -1 } });
    TestBed.inject(AdventureContext).problems.set([
      { section: 'custom_maps[1].desktop', path: '/default_strategy_item_fail/margin', message: 'must be at least 0' },
      { section: 'custom_maps[0].desktop', path: '/game_speed', message: 'must be at most 43' }
    ]);
    create(section, 'map');
    fixture.componentRef.setInput('mapIndex', 1);
    fixture.componentRef.setInput('device', 'desktop');
    fixture.detectChanges();

    expect(el.querySelector('#k_fail_0_margin')?.classList).toContain('is-invalid');
    expect(el.querySelector('.field-problem')?.textContent).toBe('margin: must be at least 0');
    expect(el.querySelector('.section-problems li')?.textContent).toBe('default_strategy_item_fail › margin: must be at least 0');
    expect(el.querySelectorAll('.section-problems li').length).toBe(1);

    events.next('save');
    expect(section.getSnakeParams()).toEqual({ default_strategy_item_fail: { retry: 2, margin: -1 } });
    // the strategies card opened by itself, because of the problem
    expect(el.querySelector('#k_failToggle')?.getAttribute('aria-expanded')).toBe('true');
  });

  it('collapses the advanced cards, with a summary, and hides an empty map profile', () => {
    const section = new MapParameters();
    section.loadConfiguration({ default_strategy_item_fail: [{ retry: 2 }, { ignore: true }] });
    create(section, 'map');
    const body = (card: string) => el.querySelector<HTMLElement>(`.${card} .card-body`);

    expect(el.querySelector('.section-profile')).toBeNull();
    expect(el.querySelector('.fail-strategies .card-summary')?.textContent).toBe("This section's list (2 strategies)");
    expect(body('section-templates')?.hidden).toBe(true);
    expect(el.querySelector('.section-templates .card-summary')?.textContent).toBe('None');

    el.querySelector<HTMLElement>('#k_templatesToggle')?.click();
    fixture.detectChanges();
    expect(body('section-templates')?.hidden).toBe(false);
  });

  it('opens the strategies card when the section has strategies, and keeps it open while they are removed', () => {
    const section = new MapParameters();
    section.loadConfiguration({ default_strategy_item_fail: [{ retry: 2 }] });
    create(section, 'map');
    const failBody = () => el.querySelector<HTMLElement>('.fail-strategies .card-body');

    expect(failBody()?.hidden).toBe(false);
    el.querySelector<HTMLElement>('#k_fail_0_remove')?.click();
    fixture.detectChanges();
    expect(failBody()?.hidden).toBe(false);

    create(new MapParameters(), 'map');
    expect(failBody()?.hidden).toBe(true);
    el.querySelector<HTMLElement>('#k_failToggle')?.click();
    fixture.detectChanges();
    expect(failBody()?.hidden).toBe(false);
  });

  it('bases a map section on a profile and saves it (spec: Boss maps)', () => {
    TestBed.inject(AdventureContext).update({
      general_configurations: { general: { define_templates: [{ template_name: 'boss', _editor: { kind: 'map_section' }, template_value: { game_speed: 20 } }] } }
    });
    const section = new MapParameters();
    section.loadConfiguration({ game_speed: 9 });
    create(section, 'map');
    // shown, collapsed, once there is a profile to choose
    expect(el.querySelector('.section-profile .card-summary')?.textContent).toBe('None');
    expect(el.querySelector<HTMLElement>('.section-profile .card-body')?.hidden).toBe(true);

    const select = el.querySelector<HTMLSelectElement>('#k_profileNew');
    if (select === null) {
      throw new Error('no profile select');
    }
    select.value = 'boss';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    events.next('save');

    expect(section.getSnakeParams()).toEqual({ game_speed: 9, template: 'boss' });
    expect(el.querySelector('.section-profile .card-summary')?.textContent).toBe('boss');
  });

  it('saves its templates and asks to rename the uses of a renamed one (spec: Renaming)', () => {
    const adventure = TestBed.inject(AdventureContext);
    adventure.update({ custom_maps: [{ general: { fruit_list: [{ template: 'golden' }, { template: 'golden' }] } }] });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const section = new MapParameters();
    section.loadConfiguration({ define_templates: [{ template_name: 'golden', _editor: { kind: 'fruit_item' }, template_value: {} }] });
    create(section, 'map');
    fixture.componentRef.setInput('mapIndex', 0);
    fixture.detectChanges();

    const name = el.querySelector<HTMLInputElement>('#k_tpl_0_name');
    if (name === null) {
      throw new Error('no name input');
    }
    name.value = 'gold';
    name.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    events.next('save');

    expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining('custom_maps[0].general.fruit_list[1]'));
    expect(section.getSnakeParams()).toEqual({ define_templates: [{ template_name: 'gold', _editor: { kind: 'fruit_item' }, template_value: {} }] });
    expect(adventure.takeRenames()).toEqual([{ from: 'golden', to: 'gold', mapIndex: 0, device: 'general' }]);
  });

  it('bases whole lists on list templates (strategies and event actions)', () => {
    TestBed.inject(AdventureContext).update({
      general_configurations: { general: { define_templates: [
        { template_name: 'patient', _editor: { kind: 'fail_strategy_list' }, template_value: [{ retry: 3 }] },
        { template_name: 'open doors', _editor: { kind: 'action_list' }, template_value: [] }
      ] } }
    });
    const section = new MapParameters();
    section.loadConfiguration({ on_start: { set_conditions: { template: 'open doors' } } });
    create(section, 'map');

    expect(el.querySelector<HTMLSelectElement>('#k_on_start_use_template')?.value).toBe('open doors');
    el.querySelector<HTMLButtonElement>('#k_failUseTemplate')?.click();
    fixture.detectChanges();
    events.next('save');
    expect(section.getSnakeParams()).toEqual({ default_strategy_item_fail: { template: 'patient' }, on_start: { set_conditions: { template: 'open doors' } } });

    el.querySelector<HTMLButtonElement>('#k_on_start_useClear')?.click();
    el.querySelector<HTMLButtonElement>('#k_failUseClear')?.click();
    fixture.detectChanges();
    events.next('save');
    expect(section.getSnakeParams()).toBeNull();
  });

  describe('map events', () => {
    function change(id: string, value: string) {
      const control = el.querySelector<HTMLInputElement | HTMLSelectElement>('#' + id)!;
      control.value = value;
      control.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    }
    function click(id: string) {
      el.querySelector<HTMLElement>('#' + id)!.click();
      fixture.detectChanges();
    }

    it('saves an action added to the start event (spec: Action on start)', () => {
      const section = new MapParameters();
      create(section, 'map');

      click('k_on_start_add');
      change('k_on_start_0_scope', 'map');
      change('k_on_start_0_name', 'door');
      change('k_on_start_0_value', 'no');
      events.next('save');

      expect(section.getSnakeParams()).toEqual({ on_start: { set_conditions: [{ map_condition_name: 'door', set_value: false }] } });
    });

    it('collapses the events card, with the events that do something in its header', () => {
      const section = new MapParameters();
      section.loadConfiguration({ on_finish: { set_conditions: [{ global_condition_name: 'a', set_value: true }, { global_condition_name: 'b', set_value: 1 }] } });
      create(section, 'map');

      expect(el.querySelector<HTMLElement>('.map-events .card-body')?.hidden).toBe(true);
      expect(el.querySelector('.map-events .card-summary')?.textContent).toBe('When the map is cleared: 2 actions');
      click('k_eventsToggle');
      expect(el.querySelector<HTMLElement>('.map-events .card-body')?.hidden).toBe(false);
      click('k_on_start_add');
      change('k_on_start_0_name', 'door');
      expect(el.querySelector('.map-events .card-summary')?.textContent).toBe('When the map starts: 1 action; When the map is cleared: 2 actions');
    });

    it('leaves out an event with no actions, and on_die with no options either (spec: Empty event)', () => {
      const section = new AdventureGlobalParameters();
      section.loadConfiguration({
        on_finish: { set_conditions: [{ global_condition_name: 'won', set_value: true }] },
        on_die: { set_conditions: { life_condition_name: 'hits', set_value: 0 } },
        game_speed: 3
      });
      create(section, 'global');
      expect(el.querySelectorAll('.map-event .action').length).toBe(2);

      click('k_on_finish_0_remove');
      click('k_on_die_0_remove');
      events.next('save');

      expect(section.getSnakeParams()).toEqual({ game_speed: 3 });
    });

    it('keeps the on-die options next to its actions, and the other keys of an event', () => {
      const configuration = {
        on_start: { set_conditions: { map_condition_name: 'a', set_value: 1 }, note: 'x' },
        on_die: { reset_item_list: true, set_conditions: [{ global_condition_name: 'deaths', set_value: { add: 1 } }] }
      };
      const section = new MapParameters();
      section.loadConfiguration(configuration);
      create(section, 'map');

      events.next('save');
      expect(section.getSnakeParams()).toEqual(configuration);

      click('k_on_start_0_remove');
      click('k_on_die_add');
      change('k_on_die_1_name', 'lost');
      change('k_on_die_1_value', 'yes');
      events.next('save');
      expect(section.getSnakeParams()).toEqual({
        on_start: { note: 'x' },
        on_die: { reset_item_list: true, set_conditions: [{ global_condition_name: 'deaths', set_value: { add: 1 } }, { global_condition_name: 'lost', set_value: true }] }
      });
    });

    it("suggests the adventure's variable names, with map variables only from this map", () => {
      TestBed.inject(AdventureContext).update({
        general_configurations: { general: { on_start: { set_conditions: { global_condition_name: 'points', set_value: 0 } } } },
        custom_maps: [
          { general: { fruit_list: [{ on_eat: { set_conditions: { map_condition_name: 'keys', set_value: { add: 1 } } } }] } },
          { general: { on_start: { set_conditions: { map_condition_name: 'elsewhere', set_value: true } } } }
        ]
      });
      create(new MapParameters(), 'map');
      fixture.componentRef.setInput('mapIndex', 0);
      fixture.detectChanges();

      click('k_on_start_add');
      const options = () => Array.from(el.querySelectorAll('#k_on_start_0_names option')).map(o => [o.getAttribute('value'), o.textContent]);
      expect(options()).toEqual([['points', 'number']]);
      change('k_on_start_0_scope', 'map');
      expect(options()).toEqual([['keys', 'number']]);
    });

    it('shows an event set by a template read-only, and actions based on one in the template editor', () => {
      const section = new MapParameters();
      section.loadConfiguration({ on_finish: { template: 'celebrate' }, on_die: { set_conditions: { template: 'penalty' } } });
      create(section, 'map');

      const badges = Array.from(el.querySelectorAll('.map-event .templated-badge')).map(b => b.textContent);
      expect(badges).toEqual(['Set by template "celebrate"']);
      expect(el.querySelector<HTMLSelectElement>('#k_on_die_use_template')?.value).toBe('penalty');
      events.next('save');
      expect(section.getSnakeParams()).toEqual({ on_finish: { template: 'celebrate' }, on_die: { set_conditions: { template: 'penalty' } } });
    });
  });

  it('saves the fields of its scope when the parent saves, and reloads them on cancel', () => {
    const section = new AdventureGlobalParameters();
    section.loadConfiguration({ game_speed: 12, a: 1 });
    create(section, 'global');

    const difficulty = el.querySelector<HTMLInputElement>('#define_difficulty_k')!;
    difficulty.click();
    fixture.detectChanges();
    events.next('save');
    expect(section.getSnakeParams()).toEqual({ game_speed: 12, difficulty: 1, a: 1 });

    el.querySelector<HTMLInputElement>('#define_game_speed_k')!.click();
    fixture.detectChanges();
    events.next('cancel');
    fixture.detectChanges();
    expect(el.querySelector<HTMLInputElement>('#define_game_speed_k')!.checked).toBe(true);
    events.next('save');
    expect(section.gameSpeed).toBe(12);
  });
});
