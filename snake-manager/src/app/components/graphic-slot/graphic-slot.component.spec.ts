import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { noGraphics, sampleGraphic, stubEngine, stubGraphics } from '../../../testing/graphics';
import { testImports, testProviders } from '../../../testing/test-setup';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { GraphicSlot, InheritedGraphic } from '../../models/sectionGraphics';
import { asRecord } from '../../utils';
import { UserTemplate } from '../../models/userTemplate';
import { PublicTemplateService } from '../../services/public-template.service';
import { TemplateOption, userTemplateOptions } from '../../variables/template-registry';
import { SectionContext } from '../section-parameters/section-context';
import { GraphicSlotComponent } from './graphic-slot.component';

const gem = sampleGraphic('graphic_item');
const user = (id: string, name: string, sample = gem, enabled = true): UserTemplate => ({
  _id: id, name, description: '', enabled, template_type: sample.template_type as UserTemplate['template_type'], creation_date: '', modification_date: '',
  template: sample.template, inner_templates: sample.inner_templates, parameter_info: sample.parameter_info
});
const number = gem.parameter_info.find(parameter => parameter.type === 'number')!;

describe('GraphicSlotComponent (spec: graphic-assignment)', () => {
  let fixture: ComponentFixture<GraphicSlotComponent>;
  let element: HTMLElement;
  let stub: ReturnType<typeof stubGraphics>;
  let slot: GraphicSlot;
  let changes: number;

  function setUp(options: readonly TemplateOption[], loader?: object) {
    stub = stubGraphics();
    TestBed.configureTestingModule({
      imports: [...testImports], providers: [...testProviders, SectionContext, { provide: EngineLoaderService, useValue: loader ?? stub.loader }]
    });
    TestBed.inject(SectionContext).templateOptions.set(options);
    vi.stubGlobal('IntersectionObserver', class {
      constructor(private readonly seen: (entries: { isIntersecting: boolean }[]) => void) {}
      observe() { this.seen([{ isIntersecting: true }]); }
      disconnect() { /* nothing */ }
    });
  }
  async function render(value: unknown, inputs: { inherited?: InheritedGraphic; emptyText?: string; kind?: string; place?: string | null } = {}) {
    slot = GraphicSlot.from(value);
    fixture = TestBed.createComponent(GraphicSlotComponent);
    element = fixture.nativeElement;
    // for the focus
    document.body.append(element);
    changes = 0;
    fixture.componentInstance.changed.subscribe(() => changes++);
    for (const [name, input] of Object.entries({ slot, kind: 'graphic_item', label: 'Item', place: 'item.entity', key: 'k', ...inputs })) {
      fixture.componentRef.setInput(name, input);
    }
    await settle();
  }
  async function settle() {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await new Promise(resolve => setTimeout(resolve));
    }
    fixture.detectChanges();
  }
  async function click(selector: string) {
    element.querySelector<HTMLButtonElement>(selector)!.click();
    await settle();
  }
  /** The buttons of the row, by their text. */
  const buttons = () => Array.from(element.querySelectorAll('.graphic-slot-actions button'), button => button.textContent!.trim());
  const focused = () => document.activeElement?.id;
  const setNumber = async (value: number) => {
    const input = element.querySelector<HTMLInputElement>(`[data-name="${number.name}"] input`)!;
    input.value = String(value);
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
    await settle();
  };
  const library = () => userTemplateOptions([user('a', 'Coin'), user('b', 'Gem'), user('w', 'Ice', sampleGraphic('graphic_wall'))], new Set());

  afterEach(() => { element.remove(); vi.unstubAllGlobals(); });

  it('offers only the graphics of its type, each one drawn, and uses the chosen one (Matching type)', async () => {
    setUp(library());
    await render(undefined);
    expect(element.querySelector('.graphic-slot-empty')!.textContent).toBe('Game default');
    expect(element.querySelector<HTMLElement>('.default-graphic')!.hidden).toBe(false);
    expect(stub.defaults).toMatchObject([{ place: 'item.entity', destroyed: false, options: { celdas: 1, pxCelda: 40 } }]);
    await click('#k_choose');
    expect(Array.from(element.querySelectorAll('.graphic-option'), option => option.textContent!.trim())).toEqual(["Game's default", 'Coin', 'Gem']);
    expect(stub.previews).toHaveLength(2);
    expect(element.querySelector('#k_use_template, app-template-preview')).toBeNull();

    await click('[data-option="user:b"]');
    expect(slot.getSnakeParams()).toEqual({ user_template: 'b' });
    expect(changes).toBe(1);
    expect(element.querySelector('.graphic-slot-name')!.textContent).toBe('Gem');
    expect(element.querySelector('.default-graphic')).toBeNull();
    expect(stub.defaults[0].destroyed).toBe(true);
    expect(element.querySelector('.graphic-option')).toBeNull();
  });

  it('draws the default effect small, and nothing where what applies is unknown', async () => {
    setUp([]);
    await render(undefined, { kind: 'graphic_effect', place: 'item.on_eat' });
    expect(stub.defaults).toMatchObject([{ place: 'item.on_eat', options: { celdas: 11, pxCelda: 6 } }]);
    await render(undefined, { place: null }); // a wall zone
    expect(element.querySelector('.default-graphic')).toBeNull();
    await render(undefined, { emptyText: 'Not chosen' });
    expect(element.querySelector('.default-graphic')).toBeNull();
  });

  it('offers a disabled one only where it is already used', () => {
    const templates = [user('a', 'Coin'), user('off', 'Old', gem, false)];
    expect(userTemplateOptions(templates, new Set()).map(option => option.name)).toEqual(['a']);
    expect(userTemplateOptions(templates, new Set(['off'])).map(option => option.name)).toEqual(['a', 'off']);
  });

  it('sets its parameters for this use only, and draws them (Parameters of a chosen graphic)', async () => {
    setUp(library());
    await render({ user_template: 'a' });
    await click('#k_adjust');
    const input = element.querySelector<HTMLInputElement>(`[data-name="${number.name}"] input`)!;
    input.value = String(number.max);
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
    await settle();
    expect(slot.getSnakeParams()).toEqual({ user_template: { template_name: 'a', [number.name]: number.max } });
    // the one in the row and the large one, both with the value
    expect(stub.previews).toHaveLength(2);
    const plain = JSON.stringify(stub.previews[0].definition);
    expect(plain).toBe(JSON.stringify(stub.previews[1].definition));
    await render({ user_template: 'a' });
    expect(JSON.stringify(stub.previews[2].definition)).not.toBe(plain);
  });

  it('takes a formula for a colour, saved with this use, and keeps one it cannot edit (Custom walls that vary, Colour that changes over time)', async () => {
    setUp(library());
    await render({ user_template: 'w' }, { kind: 'graphic_wall', place: 'walls.entity' });
    await click('#k_adjust');
    await click('#k_parameter_0_step_add');
    await click('[data-step="rotate_hue"]');
    const degrees = element.querySelector<HTMLInputElement>('#k_parameter_0_step_0_number')!;
    degrees.value = '40';
    degrees.dispatchEvent(new Event('change'));
    await settle();
    expect(slot.getSnakeParams()).toEqual({ user_template: { template_name: 'w', main: { rotate_hue: { color: '{{cell_generated_color}}', degrees: 40 } } } });

    const moving = { user_template: { template_name: 'w', main: { gradient: ['{{map_base_color}}', { red: 1 }] } } };
    await render(moving, { kind: 'graphic_wall', place: 'walls.entity' });
    await click('#k_adjust');
    expect(changes).toBe(0);
    expect(slot.getSnakeParams()).toEqual(moving);
    expect(element.querySelector('[data-name="main"] input')).toBeNull();
    await click('[data-name="main"] .clear-kept');
    expect(slot.getSnakeParams()).toEqual({ user_template: 'w' });
    expect(element.querySelector<HTMLSelectElement>('[data-name="main"] select')!.value).toBe('cell');
  });

  it('keeps the values when the same graphic is chosen again, and drops them with another', async () => {
    setUp(library());
    const value = { user_template: { template_name: 'a', [number.name]: 5 } };
    await render(value);
    await click('#k_choose');
    await click('[data-option="user:a"]');
    expect(slot.getSnakeParams()).toEqual(value);
    expect(changes).toBe(0);
    await click('#k_choose');
    await click('[data-option="user:b"]');
    expect(slot.getSnakeParams()).toEqual({ user_template: 'b' });
  });

  it('leaves the graphic as it was when choosing is cancelled (Changing a graphic, Cancelling)', async () => {
    setUp(library());
    await render({ user_template: 'a' });
    expect(buttons()).toEqual(['Change', 'Generate', 'Adjust', 'Clear']);
    await click('#k_choose');
    expect(buttons()).toEqual(['Cancel']);
    expect(element.querySelectorAll('.sb-btn')).toHaveLength(1);
    expect(focused()).toBe('k_cancel');
    await click('#k_cancel');
    expect(element.querySelector('.graphic-option, #k_cancel')).toBeNull();
    expect(focused()).toBe('k_choose');
    expect(slot.getSnakeParams()).toEqual({ user_template: 'a' });
    expect(changes).toBe(0);
  });

  it('shows the inherited graphic and where it comes from, again after clearing (Inherited graphic)', async () => {
    setUp(library());
    const definition = { animation: [{ sphere: { size: 33 } }] };
    await render({ user_template: 'a' }, { inherited: { source: "the adventure's general section", value: definition } });
    expect(element.querySelector('.graphic-slot-inherited')).toBeNull();
    await click('#k_clear');
    expect(slot.getSnakeParams()).toBeUndefined();
    expect(changes).toBe(1);
    expect(element.querySelector('.graphic-slot-inherited')!.textContent).toBe("From the adventure's general section");
    expect(stub.previews[stub.previews.length - 1].definition).toEqual(definition);
    expect(element.querySelector('#k_clear, #k_adjust')).toBeNull();
  });

  it.each([
    ['golden', 'Set by name "golden"'], [{ animation: [{ sphere: { size: 33 } }] }, 'Written by hand']
  ])('shows %j read-only, without its content, to clear or replace (Graphics set by name)', async (value, label) => {
    setUp(library());
    await render(value);
    expect(element.querySelector('.templated-badge')!.textContent).toBe(label);
    expect(element.innerHTML).not.toMatch(/sphere|animation/);
    await click('#k_choose');
    await click('[data-option="user:a"]');
    expect(slot.getSnakeParams()).toEqual({ user_template: 'a' });
    await render(value);
    await click('.clear-kept');
    expect(slot.getSnakeParams()).toBeUndefined();
  });

  it('draws a public graphic with its parameters, loaded once', async () => {
    setUp([]);
    TestBed.inject(PublicTemplateService).keep({
      _id: 'p', template_name: 'Ruby', description: '', template_type: 'graphic_item', template_version: 1, creator_name: 'Ana',
      publication_date: '', state: 'available', parameters: [], mine: false
    });
    await render({ public_template: 'p' });
    TestBed.inject(HttpTestingController).expectOne(`${environment.baseUrl}/public-templates/p/graphic`)
      .flush({ template: gem.template, inner_templates: gem.inner_templates, parameter_info: gem.parameter_info });
    await settle();
    expect(stub.previews).toHaveLength(1);
    expect(element.querySelector('#k_adjust')!.textContent!.trim()).toBe('Adjust');
  });

  it('shows the public graphics found by the search', async () => {
    setUp([]);
    await render(undefined);
    await click('#k_choose');
    await click('#k_use_publicSearch');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url.endsWith('/public-templates') && r.params.get('type') === 'graphic_item').flush({
      items: [{ _id: 'p', template_name: 'Ruby', description: '', template_type: 'graphic_item', template_version: 1, creator_name: 'Ana', publication_date: '', state: 'available', parameters: [], mine: false }],
      page: 1, limit: 20, total: 1, totalPages: 1
    });
    await settle();
    http.expectOne(r => r.url.endsWith('/p/graphic')).flush({ template: gem.template, inner_templates: gem.inner_templates, parameter_info: [] });
    await settle();
    expect(stub.previews).toHaveLength(1);
    await click('.public-use');
    expect(slot.getSnakeParams()).toEqual({ public_template: 'p' });
  });

  it('keeps the choice, and says why it is not drawn, with an older engine', async () => {
    setUp(library(), noGraphics);
    await render({ user_template: 'a' });
    await click('#k_adjust');
    expect(element.querySelector('.graphic-slot-adjust .graphic-unavailable')!.textContent).toContain('1.8.0');
    expect(slot.getSnakeParams()).toEqual({ user_template: 'a' });
  });

  it('says only "Game default" for an item with an older engine', async () => {
    setUp([], noGraphics);
    await render(undefined);
    expect(element.querySelector<HTMLElement>('.default-graphic')!.hidden).toBe(true);
    expect(element.querySelector('.graphic-slot-empty')!.textContent).toBe('Game default');
  });

  describe("the game's own graphic", () => {
    const live = () => stub.defaults.filter(({ destroyed }) => !destroyed);
    const slide = async (selector: string, value: string) => {
      const input = element.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await settle();
    };

    it('is the first option, and comes before the inherited one (Back to the game\'s fruit)', async () => {
      setUp(library());
      const inherited = { source: 'the global section', value: { user_template: 'a' } };
      await render(undefined, { inherited });
      // what is inherited is not adjusted here
      expect(element.querySelector('#k_adjust')).toBeNull();
      await click('#k_choose');
      expect(element.querySelector('.graphic-option')!.getAttribute('data-option')).toBe('default');
      await click('[data-option="default"]');
      expect(slot.getSnakeParams()).toEqual({ default_graphic: {} });
      expect(changes).toBe(1);
      expect(element.querySelector('.graphic-slot-name')!.textContent).toBe("Game's default");
      expect(element.querySelector('.graphic-slot-replaces')!.textContent).toBe('Instead of the one from the global section');
      expect(live()).toMatchObject([{ place: 'item.entity', options: { parametros: {} } }]);
      await click('#k_clear');
      expect(slot.getSnakeParams()).toBeUndefined();
      expect(element.querySelector('.graphic-slot-inherited')).not.toBeNull();
    });

    it('is not offered where the place is not known', async () => {
      setUp([]);
      await render(undefined, { kind: 'graphic_effect', place: null });
      await click('#k_choose');
      expect(element.querySelector('[data-option="default"]')).toBeNull();
    });

    it('opens its settings from an empty place, and chooses nothing until one changes (Untouched)', async () => {
      setUp([]);
      await render(undefined, { kind: 'graphic_enemy', place: 'normal_enemy.entity' });
      await click('#k_adjust');
      expect(element.querySelectorAll('app-setting-row')).toHaveLength(6);
      await click('#k_ok');
      expect(element.querySelector('.graphic-slot-adjust')).toBeNull();
      expect([slot.isSet, changes]).toEqual([false, 0]);
      await click('#k_adjust');
      await click('#k_default_turns_per_lap_define');
      await slide('#k_default_turns_per_lap', '3');
      expect(slot.getSnakeParams()).toEqual({ default_graphic: { turns_per_lap: 3 } });
      // the one in the row and the large one follow it (One enemy)
      expect(live()).toHaveLength(2);
      expect(live().every(({ place, options }) => place === 'normal_enemy.entity' && JSON.stringify(options).includes('"parametros":{"turns_per_lap":3}'))).toBe(true);
    });

    describe('of an effect', () => {
      const frame = async () => { await new Promise(resolve => requestAnimationFrame(resolve)); await settle(); };
      const inherited = (setting: string) => element.querySelector(`[data-setting="${setting}"] .style-inherited`)!.textContent;
      const effect = (place: string, value?: unknown) => render(value, { kind: 'graphic_effect', place });
      const saved = () => asRecord(slot.getSnakeParams())['default_graphic'];
      const turnOn = (setting: string) => click(`#k_default_${setting}_define`);

      it("is offered, and comes before the inherited one (Back to the game's crash)", async () => {
        setUp(library());
        await render(undefined, { kind: 'graphic_effect', place: 'walls.on_player_crash', inherited: { source: 'the global section', value: { user_template: 'a' } } });
        await click('#k_choose');
        await click('[data-option="default"]');
        expect(slot.getSnakeParams()).toEqual({ default_graphic: {} });
        expect(element.querySelector('.graphic-slot-replaces')!.textContent).toBe('Instead of the one from the global section');
      });

      it('has the settings of its shapes, under headings (Settings of its shapes)', async () => {
        const engine = stubEngine();
        setUp([], engine.loader);
        const keys = () => Array.from(element.querySelectorAll('[data-setting]'), row => row.getAttribute('data-setting'));
        const common = ['size', 'transparency', 'reach', 'rays', 'rotation', 'movement', 'duration', 'fade_from'];
        await effect('walls.on_player_crash');
        await click('#k_adjust');
        expect(keys()).toEqual(['colors', 'border_color', 'points', ...common]);
        expect(Array.from(element.querySelectorAll('.setting-group'), heading => heading.textContent)).toEqual(['Look', 'Spread', 'Time']);
        expect(['reach', 'fade_from', 'movement', 'duration'].map(inherited)).toEqual(['1.5 cells, as the game does', '50 %, as the game does', 'Slows down, as the game does', '10 turns, as the game does']);
        expect(element.querySelectorAll('[data-setting="colors"] .color-in-effect')).toHaveLength(3);
        await effect('item.on_eat');
        await click('#k_adjust');
        expect(keys()).toEqual(['color', 'light_colors', 'softness', ...common]);
        expect(['reach', 'fade_from', 'softness'].map(inherited)).toEqual(['5 cells, as the game does', '100 %, as the game does', 'The game decides']);
        await render(undefined);
        await click('#k_adjust');
        expect(element.querySelector('.setting-group')).toBeNull();
      });

      it('starts each setting at what the game uses, and stays chosen without any (Reach with decimals, Turning a setting off)', async () => {
        const engine = stubEngine();
        setUp([], engine.loader);
        await effect('walls.on_player_crash');
        await click('#k_adjust');
        await turnOn('reach');
        expect(saved()).toEqual({ reach: 1.5 });
        const reach = element.querySelector<HTMLInputElement>('#k_default_reach')!;
        reach.stepUp();
        reach.dispatchEvent(new Event('input'));
        await settle();
        expect(saved()).toEqual({ reach: 1.6 });
        expect(element.querySelector('[data-setting="reach"] .number-value')!.textContent).toBe('1.6 cells');
        await turnOn('reach');
        expect(slot.getSnakeParams()).toEqual({ default_graphic: {} });
        await turnOn('movement');
        const movement = element.querySelector<HTMLSelectElement>('#k_default_movement')!;
        expect(movement.value).toBe('slow_down');
        movement.value = 'speed_up';
        movement.dispatchEvent(new Event('change'));
        await settle();
        expect(saved()).toEqual({ movement: 'speed_up' });
        await click('#k_cancel');
        expect(slot.isSet).toBe(false);
      });

      it('edits the colours of the stars, always with one left and twelve at most (White and blue stars, Limits of the list)', async () => {
        const engine = stubEngine();
        setUp([], engine.loader);
        await effect('walls.on_player_crash');
        await click('#k_adjust');
        await turnOn('colors');
        expect(saved()).toEqual({ colors: [{ red: 255, green: 100, blue: 0 }, { red: 150, green: 0, blue: 0 }, { red: 255, green: 255, blue: 100 }] });
        await click('#k_default_colors_2_remove');
        await slide('#k_default_colors_0_color', '#ffffff');
        await slide('#k_default_colors_1_color', '#0000ff');
        await click('#k_default_colors_1_up');
        const [blue, white] = [{ red: 0, green: 0, blue: 255 }, { red: 255, green: 255, blue: 255 }];
        expect(saved()).toEqual({ colors: [blue, white] });
        await click('#k_default_colors_0_remove');
        expect(element.querySelector<HTMLButtonElement>('#k_default_colors_0_remove')!.disabled).toBe(true);
        const add = () => element.querySelector<HTMLButtonElement>('#k_default_colors_add')!;
        while (!add().disabled) {
          await click('#k_default_colors_add');
        }
        expect(asRecord(saved())['colors']).toHaveLength(12);
      });

      it('is drawn in a box of a fixed size, with the cells its settings need, once per frame (Reach of 10 cells)', async () => {
        const engine = stubEngine();
        setUp([], engine.loader);
        await effect('item.on_eat', { default_graphic: { reach: 9 } });
        expect(engine.defaults[0].options).not.toHaveProperty('celdas');
        const box = () => Array.from(element.querySelectorAll<HTMLElement>('app-default-graphic > span'), span => span.style.width);
        expect(box()).toEqual(['66px']);
        await click('#k_adjust');
        expect(box()).toEqual(['66px', '240px']);
        const drawn = engine.defaults.length;
        const reach = element.querySelector<HTMLInputElement>('#k_default_reach')!;
        for (const value of ['9.5', '9.8', '10']) {
          reach.value = value;
          reach.dispatchEvent(new Event('input'));
          fixture.detectChanges();
        }
        await frame();
        expect(engine.defaults.slice(drawn).map(({ options }) => asRecord(asRecord(options)['parametros'])['reach'])).toEqual([10, 10]);
        expect(engine.defaults.filter(({ destroyed }) => !destroyed)).toHaveLength(2);
        expect(box()).toEqual(['66px', '240px']);
      });

      it('keeps a value it cannot edit (Setting with a game value)', async () => {
        const engine = stubEngine();
        setUp([], engine.loader);
        const value = { default_graphic: { duration: '{{map_current_level}}', movement: 'other', colors: ['{{map_base_color}}', { template: 'Red' }] } };
        await effect('walls.on_player_crash', value);
        await click('#k_adjust');
        expect(element.querySelectorAll('app-setting-row > app-templated-badge')).toHaveLength(2);
        expect(element.querySelectorAll('app-effect-colors .entry-row > app-templated-badge')).toHaveLength(1);
        await click('#k_ok');
        expect(slot.getSnakeParams()).toEqual(value);
      });
    });

    it('does not take back a setting being opened when a template is chosen instead', async () => {
      setUp(library());
      await render(undefined);
      await click('#k_adjust');
      await click('#k_ok');
      await click('#k_choose');
      await click('[data-option="user:a"]');
      expect(element.querySelector('app-default-graphic-settings')).toBeNull();
      expect(slot.getSnakeParams()).toEqual({ user_template: 'a' });
    });

    it('starts a colour at the one of the game, and lists and numbers at the style in effect (Colour of the leaves, Softness from the style)', async () => {
      const engine = stubEngine();
      setUp([], engine.loader);
      const light_colors = [{ red: 9, green: 8, blue: 7, intensity: 6 }];
      TestBed.inject(SectionContext).graphicStyles.set({ spheres: { softness: 80, light_colors } });
      await render(undefined);
      await click('#k_adjust');
      const inherited = (setting: string) => element.querySelector(`[data-setting="${setting}"] .style-inherited`)!.textContent;
      expect(['leaves_color', 'softness', 'light_colors'].map(inherited)).toEqual(['The game decides', '80, from the style of the spheres', '1 light, from the style of the spheres']);
      expect(element.querySelector<HTMLElement>('[data-setting="leaves_color"] .color-in-effect')!.style.backgroundColor).toBe('rgb(25, 100, 50)');
      for (const setting of ['leaves_color', 'softness', 'light_colors']) {
        await click(`#k_default_${setting}_define`);
      }
      const all = { leaves_color: { red: 25, green: 100, blue: 50 }, softness: 80, light_colors };
      expect(slot.getSnakeParams()).toEqual({ default_graphic: all });
      await slide('#k_default_leaves_color', '#0000ff');
      await click('#k_default_softness_define');
      await click('#k_default_light_colors_define');
      expect(slot.getSnakeParams()).toEqual({ default_graphic: { leaves_color: { red: 0, green: 0, blue: 255 } } });
      await click('#k_default_light_colors_usual');
      expect(slot.getSnakeParams()).toEqual({ default_graphic: { leaves_color: { red: 0, green: 0, blue: 255 }, light_colors: [] } });
    });

    it('shows a setting it cannot edit read-only, draws without what a template gives, and can clear it', async () => {
      setUp([]);
      const settings = { color: { template: 'Red' }, softness: '{{map_current_level}}', stem_color: '{{map_base_color}}', leaves_color: { red: 1 } };
      await render({ default_graphic: settings });
      expect(live()[0].options).toMatchObject({ parametros: { softness: settings.softness, stem_color: settings.stem_color, leaves_color: { red: 1 } } });
      expect(JSON.stringify(live()[0].options)).not.toContain('Red');
      await click('#k_adjust');
      expect(element.querySelectorAll('app-setting-row .templated-badge')).toHaveLength(2);
      // the map's colour is edited
      expect(element.querySelector<HTMLSelectElement>('#k_default_stem_color_source')!.value).toBe('map');
      await click('[data-setting="color"] .clear-kept');
      const { color, ...rest } = settings;
      void color;
      expect(slot.getSnakeParams()).toEqual({ default_graphic: rest });
    });

    it('goes on editing with an older engine, from a neutral colour', async () => {
      setUp([], noGraphics);
      await render(undefined);
      await click('#k_adjust');
      await click('#k_default_color_define');
      expect(slot.getSnakeParams()).toEqual({ default_graphic: { color: { red: 150, green: 150, blue: 150 } } });
    });
  });

  describe('while it is adjusted', () => {
    const value = { user_template: { template_name: 'a', [number.name]: 5 } };

    it('has one Ok and one Cancel, and Ok keeps the changes (Ok)', async () => {
      setUp(library());
      await render(value);
      await click('#k_adjust');
      expect(buttons()).toEqual(['Ok', 'Cancel']);
      expect(element.querySelectorAll('.sb-btn')).toHaveLength(2);
      expect(focused()).toBe('k_ok');
      await setNumber(number.max!);
      await click('#k_ok');
      expect(element.querySelector('.graphic-slot-adjust')).toBeNull();
      expect(focused()).toBe('k_adjust');
      expect(slot.getSnakeParams()).toEqual({ user_template: { template_name: 'a', [number.name]: number.max } });
    });

    it('puts back what there was on Cancel, and draws it (Cancel)', async () => {
      setUp(library());
      await render(value);
      await click('#k_adjust');
      await setNumber(number.max!);
      await setNumber(number.min!);
      const before = changes;
      await click('#k_cancel');
      expect(slot.getSnakeParams()).toEqual(value);
      expect(changes).toBe(before + 1);
      expect(focused()).toBe('k_adjust');
      const live = stub.previews.filter(({ destroyed }) => !destroyed);
      expect(live).toHaveLength(1);
      expect(JSON.stringify(live[0].definition)).toBe(JSON.stringify(stub.previews[0].definition));
    });

    it('tells nothing on Cancel when nothing changed', async () => {
      setUp(library());
      await render(value);
      await click('#k_adjust');
      await click('#k_cancel');
      expect(changes).toBe(0);
    });

    it('chooses nothing after Cancel in an empty place (Cancel in an empty place)', async () => {
      setUp([]);
      await render(undefined);
      await click('#k_adjust');
      await click('#k_default_color_define');
      expect(slot.isSet).toBe(true);
      await click('#k_cancel');
      expect(slot.isSet).toBe(false);
      expect(element.querySelector('.graphic-slot-empty')).not.toBeNull();
    });

    it('has only Close for a graphic with nothing to adjust', async () => {
      setUp([{ name: 'Plain', kind: 'graphic_item', parameters: [], perDevice: false, content: { body: { animation: [{ sphere: { size: 33 } }] }, inner: [], info: [] } }]);
      await render({ template: 'Plain' });
      expect(buttons()).toEqual(['Change', 'Generate', 'Preview', 'Clear']);
      await click('#k_adjust');
      expect(buttons()).toEqual(['Close']);
      expect(focused()).toBe('k_close');
      await click('#k_close');
      expect(buttons()).toContain('Preview');
      expect(changes).toBe(0);
    });
  });

  it('names a template that is not found, and saves it unchanged', async () => {
    setUp([]);
    await render({ template: 'Gone' });
    expect(element.querySelector('.graphic-slot-name')!.textContent).toBe('Gone (not found here)');
    expect(element.querySelector('.graphic-unknown')).not.toBeNull();
    expect(slot.getSnakeParams()).toEqual({ template: 'Gone' });
  });
});
