import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { testImports, testProviders } from '../../../testing/test-setup';
import { eDirection } from 'src/app/enums/eDirection';
import { eEnemyType } from 'src/app/enums/eEnemyType';
import { eSelectButton } from 'src/app/enums/eSelectButton';
import type { OpcionesJuego } from 'src/app/engine/snake-engine';
import { EngineLoaderService } from 'src/app/engine/engine-loader.service';
import { Action } from 'src/app/models/action';
import { EnemyData } from 'src/app/models/EnemyData';
import { GiveUpStrategy } from 'src/app/models/failStrategy';
import { ItemOnEat } from 'src/app/models/itemBehaviour';
import { SectionGraphics } from 'src/app/models/sectionGraphics';
import { AdventureService } from 'src/app/services/adventure.service';
import { GamePlayerService } from 'src/app/services/game-player.service';
import { JsonObject, asRecord } from 'src/app/utils';
import { AdventureContext } from 'src/app/variables/adventure-context';
import { BoardComponent } from '../board/board.component';
import { EditAdventureComponent } from './edit-adventure.component';
import { EnemyQuantitiesComponent } from '../enemy-quantities/enemy-quantities.component';
import { ItemLimitComponent } from '../item-limit/item-limit.component';
import { OnDieParametersComponent } from '../on-die-parameters/on-die-parameters.component';
import { RangeDetailsComponent } from '../range-details/range-details.component';
import { SectionParametersComponent } from '../section-parameters/section-parameters.component';
import { BoardGridComponent } from '../walls/board-grid/board-grid.component';
import { WallsComponent } from '../walls/walls.component';

/** The whole editor with its real children: a test plays what is not saved, and leaves no trace. */
describe('Testing unsaved changes (spec: map-test)', () => {
  let fixture: ComponentFixture<EditAdventureComponent>;
  let element: HTMLElement;
  let updateAdventure: ReturnType<typeof vi.fn<(...args: unknown[]) => Observable<unknown>>>;
  let expandConfiguration: ReturnType<typeof vi.fn<(id: string, configuration: object) => Observable<{ configuration: object }>>>;
  const play = vi.fn<(load: () => Promise<unknown>, options: OpcionesJuego) => Promise<void>>();

  const configuration = {
    general_configurations: { _editor: { id: 'g' }, general: { game_speed: 10, lives: 3 } },
    custom_maps: [
      {
        _editor: { id: 'a' }, name: 'a',
        general: {
          game_speed: 11,
          difficulty_index: { template: 'index' },
          walls: Array.from({ length: 20 }, () => Array.from({ length: 35 }, () => 0)),
          fruit_list: [{ x: 1, y: 1 }, { template: 'snack' }],
          define_templates: [
            { template_name: 'night', _editor: { kind: 'map_section' }, template_value: { game_speed: 5 } },
            { template_name: 'snack', _editor: { kind: 'fruit_item' }, template_value: { x: 2, y: 2 } },
            { template_name: 'index', _editor: { kind: 'number' }, template_value: 7 }
          ]
        }
      },
      { _editor: { id: 'b' }, name: 'b' }
    ]
  };

  async function settle() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function open(stored: object = configuration) {
    updateAdventure = vi.fn<(...args: unknown[]) => Observable<unknown>>().mockReturnValue(of({}));
    expandConfiguration = vi.fn<(id: string, configuration: object) => Observable<{ configuration: object }>>(
      (_id, value) => of({ configuration: { ...value, expanded: true } }));
    play.mockClear();
    TestBed.configureTestingModule({
      imports: [EditAdventureComponent, ...testImports],
      providers: [
        ...testProviders,
        { provide: EngineLoaderService, useValue: { loadConfigurationTools: () => Promise.resolve(null), loadGraphicsTools: () => Promise.resolve(null), load: () => Promise.resolve(null), warnIfUnsupported: () => Promise.resolve() } },
        { provide: AdventureService, useValue: {
          getStoredAdventure: () => of({ _id: 'abc', name: 'A', description: '', ready: true, configuration: structuredClone(stored) }),
          updateAdventure: (...args: unknown[]) => updateAdventure(...args),
          expandConfiguration: (id: string, value: object) => expandConfiguration(id, value)
        } },
        { provide: GamePlayerService, useValue: { play, testWarnings: () => [] } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'abc' })), snapshot: {} } },
      ]
    });
    fixture = TestBed.createComponent(EditAdventureComponent);
    element = fixture.nativeElement;
    await settle();
  }

  const all = <T extends HTMLElement>(selector: string, within: ParentNode = element) => Array.from(within.querySelectorAll<T>(selector));
  async function click(target: string | HTMLElement) {
    const found = typeof target === 'string' ? element.querySelector<HTMLElement>(target) : target;
    expect(found, String(target)).not.toBeNull();
    found!.click();
    await settle();
  }
  const rows = () => all('app-map-list-element li');
  const mapTab = (title: string) => click(all('app-map-editor > .tab > .tablinks').find(tab => tab.textContent?.trim() === title)!);
  const mapHost = () => element.querySelector<HTMLElement>('app-map-editor .tabcontent:not(.disabled) app-edit-map-parameters')!;
  const globalHost = () => element.querySelector<HTMLElement>('app-edit-adventure-parameters')!;
  const button = (host: HTMLElement, name: string) => host.querySelector<HTMLButtonElement>(name)!;
  const context = () => fixture.debugElement.injector.get(AdventureContext);
  const adventure = () => fixture.componentInstance.globalAdventure()!;
  const model = () => JSON.stringify(adventure().getSnakeParams());
  const draft = () => context().draft(adventure(), context().unsavedSections());
  const mapOf = (json: object, index = 0) => asRecord((asRecord(json)['custom_maps'] as unknown[])[index]);
  const general = (json: object) => asRecord(mapOf(json)['general']);

  const within = <T>(type: new (...args: never[]) => T, matches: (component: T) => boolean = () => true): T => {
    const found = fixture.debugElement.queryAll(By.directive(type as never)).map(each => each.componentInstance as T).find(matches);
    if (found === undefined) {
      throw new Error(`no ${type.name}`);
    }
    return found;
  };
  const editor = (key = 'map_general') => within(SectionParametersComponent, each => each.key() === key);
  const field = (key: string) => editor().numberFields().find(each => each.key === key)!;
  const range = (key: string) => within(RangeDetailsComponent, each => each.key().includes(key));
  const walls = () => within(WallsComponent);
  const graphics = (appearance: JsonObject) => { editor().graphics.set(new SectionGraphics(appearance)); editor().graphicsChanged(); };
  const setSpeed = (value: number, key?: string) => {
    const section = editor(key);
    section.numberGroup(section.numberFields().find(each => each.key === 'game_speed')!).controls.value.setValue(value);
    section.markEdited();
  };
  async function openMap() {
    await click(rows()[0]);
    await mapTab('General Device Config');
  }

  /** Each kind of edit in the first map's general section, and what the draft has then. */
  const edits: [string, () => void | Promise<void>, (section: JsonObject) => void][] = [
    ['a number', () => setSpeed(20), section => expect(section['game_speed']).toBe(20)],
    ['a calculation', () => editor().setExpression(field('game_speed'), { add: [1, 2] }), section => expect(section['game_speed']).toEqual({ add: [1, 2] })],
    ['a cleared field', () => editor().clearKept('difficulty_index'), section => expect('difficulty_index' in section).toBe(false)],
    ['the board', () => within(BoardGridComponent).cellClick.emit({ i: 3, j: 3 }), section => expect((section['walls'] as number[][])[3][3]).toBe(1)],
    ['the size of the board', () => {
      const board = within(BoardComponent);
      board.dimensionX = 30;
      board.generateDimensions();
      editor().markEdited();
    }, section => expect((section['walls'] as number[][])[0].length).toBe(30)],
    ['an enemy', () => {
      walls().enemies.list.push(new EnemyData(4, 5, eDirection.left, eEnemyType.normal));
      walls().updateFromList();
    }, section => expect(asRecord(asRecord(section['enemy_details'])['enemy_definitions'])['normal']).toEqual([expect.objectContaining({ x: 5, y: 4, direction: 'left' })])],
    ['an item', () => {
      const [item] = walls().fruits.list;
      item.onEat ??= new ItemOnEat();
      item.onEat.addScore = 30;
      walls().updateFromList();
    }, section => expect((section['fruit_list'] as unknown[])[0]).toEqual({ x: 1, y: 1, on_eat: { add_score: 30 } })],
    ['the enemy quantities', async () => {
      within(EnemyQuantitiesComponent, each => each.key().startsWith('map_general')).setDefineEnemyQuantities(true);
      await settle();
      range('_normal').changeSelectedOption(eSelectButton.Fixed);
      range('_normal').conditionalInput().controls.inputFixed!.setValue(4);
    }, section => expect(asRecord(asRecord(section['enemy_details'])['quantities'])['normal']).toBe(4)],
    ['the fruit required', async () => {
      // still on after a Cancel
      if (!editor().defineFruitRequired()) {
        await click('[id^="defineFruitRequired"][id$="map_general"]');
      }
      const quantity = within(RangeDetailsComponent, each => each.rangeQuantity() === editor().section().fruitRequired);
      quantity.changeSelectedOption(eSelectButton.Fixed);
      quantity.conditionalInput().controls.inputFixed!.setValue(6);
    }, section => expect(section['fruit_required']).toBe(6)],
    ['the item limit', () => {
      const limit = within(ItemLimitComponent, each => each.key().startsWith('map_general'));
      limit.form.patchValue({ define: true, mode: 'maximum', maximum: 8 });
      limit.setDefined(true);
      limit.setMode('maximum');
      limit.form.markAsDirty();
    }, section => expect(section['limit_item_quantity']).toBe(8)],
    ['a strategy', () => {
      editor().failStrategies().add(new GiveUpStrategy());
      editor().failStrategiesChanged();
    }, section => expect(section['default_strategy_item_fail']).toBeDefined()],
    ['an event', () => {
      editor().eventActions().on_start.add(Action.load({ global_condition_name: 'door', set_value: true })!);
      editor().markEdited();
    }, section => expect(section['on_start']).toEqual({ set_conditions: [{ global_condition_name: 'door', set_value: true }] })],
    ['what happens on death', () => {
      const onDie = within(OnDieParametersComponent, each => each.key().startsWith('map_general'));
      onDie.defineResetRequiredItemList.set(true);
      onDie.changeOptionList(eSelectButton.Yes);
    }, section => expect(section['on_die']).toEqual({ reset_item_list: true })],
    ['a graphic', () => graphics({ graphic_defaults: { snake: { head: { template: 'Dragon' } } } }),
      section => expect(section['appearance']).toEqual({ graphic_defaults: { snake: { head: { template: 'Dragon' } } } })],
    ['a wall zone', () => graphics({ graphic_defaults: { walls: { regions: [{ x: 0, entity: { template: 'Ice' } }] } } }),
      section => expect(section['appearance']).toEqual({ graphic_defaults: { walls: { regions: [{ x: 0, entity: { template: 'Ice' } }] } } })],
    ['the styles', () => graphics({ graphic_styles: { walls: { color: { red: 1, green: 2, blue: 3 } } } }),
      section => expect(section['appearance']).toEqual({ graphic_styles: { walls: { color: { red: 1, green: 2, blue: 3 } } } })],
    ['the colors', () => {
      editor().setBaseColor({ red: 1, green: 2, blue: 3 });
      editor().setBackgroundColor({ red: 4, green: 5, blue: 6 });
    }, section => expect([section['base_color'], section['background_base_color']]).toEqual([{ red: 1, green: 2, blue: 3 }, { red: 4, green: 5, blue: 6 }])],
    ['the profile', () => editor().setProfile('night'), section => expect(section['template']).toBe('night')],
    ['a renamed template', () => {
      editor().templates().definitions.find(definition => definition.name === 'snack')!.name = 'treat';
      editor().markEdited();
    }, section => {
      expect((section['define_templates'] as JsonObject[]).map(entry => entry['template_name'])).toEqual(['night', 'treat', 'index']);
      expect((section['fruit_list'] as unknown[])[1]).toEqual({ template: 'treat' });
    }],
    ['the body of a map section template', async () => {
      if (!editor().templatesOpen()) {
        await click('#map_general_templatesToggle');
      }
      await click('.section-templates .template-toggle, .section-templates [aria-expanded="false"]');
      const nested = within(SectionParametersComponent, each => each.templateBody());
      nested.setBaseColor({ red: 9, green: 9, blue: 9 });
      nested.hostGroup().updateValueAndValidity();
    }, section => expect(asRecord((section['define_templates'] as JsonObject[])[0]['template_value'])).toEqual({ game_speed: 5, base_color: { red: 9, green: 9, blue: 9 } })],
  ];

  describe('the draft', () => {
    /** What the section writes with nothing edited: the same in every spec. */
    let untouched: object | null = null;

    beforeEach(async () => {
      await open();
      await openMap();
      if (untouched === null) {
        editor().markEdited();
        await settle();
        untouched = draft();
        TestBed.resetTestingModule();
        await open();
        await openMap();
      }
    });

    for (const [kind, edit, check] of edits) {
      it(`has ${kind}, leaves no trace after Cancel, and is what Save sends`, async () => {
        const before = model();
        await edit();
        await settle();
        expect(context().unsavedSections().map(section => section.label)).toEqual(['General Device Config']);

        const json = draft();
        await settle();

        check(general(json));
        expect(model()).toBe(before);
        expect(context().takeRenames()).toEqual([]);
        expect(context().unsavedSections().length).toBe(1);
        expect(draft()).toEqual(json);

        await click(button(mapHost(), '.cancel-section'));
        expect(model()).toBe(before);
        expect(context().unsavedSections()).toEqual([]);
        editor().markEdited();
        await settle();
        expect(draft()).toEqual(untouched);
        await click(button(mapHost(), '.cancel-section'));

        await edit();
        await settle();
        draft();
        await click(button(mapHost(), '.save-section'));
        expect(updateAdventure).toHaveBeenCalledOnce();
        expect(updateAdventure.mock.calls[0][3]).toEqual(json);
      });
    }

    it('does not mark a copied graphic as used, nor forget it for the save', async () => {
      const useGraphics = vi.spyOn(context(), 'useGraphicsOnSave');
      setSpeed(20);
      await settle();
      draft();
      expect(useGraphics).not.toHaveBeenCalled();

      await click(button(mapHost(), '.save-section'));
      expect(useGraphics).toHaveBeenCalledOnce();
    });

    it('leaves a graphic being adjusted open, and Cancel still undoes it (Testing with the settings open)', async () => {
      const before = model();
      const id = '#map_general_graphics_snake_head';
      await click('#map_general_graphicsToggle');
      await click('#map_general_graphics_elementsToggle');
      await click(`${id}_adjust`);
      await click(`${id}_default_color_define`);

      const head = asRecord(asRecord(asRecord(asRecord(general(draft())['appearance'])['graphic_defaults'])['snake'])['head']);
      await settle();
      expect(asRecord(head['default_graphic'])['color']).toBeDefined();
      expect(model()).toBe(before);
      expect(context().unsavedSections().length).toBe(1);
      expect(element.querySelector(`${id}_ok`)).not.toBeNull();

      await click(`${id}_cancel`);
      expect(editor().graphics().getSnakeParams()).toBeNull();
      expect(context().unsavedSections()).toEqual([]);
    });

    it('leaves open one in the body of a map section template', async () => {
      await click('#map_general_templatesToggle');
      await click('.section-templates .template-toggle, .section-templates [aria-expanded="false"]');
      const nested = within(SectionParametersComponent, each => each.templateBody());
      const id = `#${nested.key()}_graphics_snake_head`;
      await click(`#${nested.key()}_graphicsToggle`);
      await click(`#${nested.key()}_graphics_elementsToggle`);
      await click(`${id}_adjust`);
      await click(`${id}_default_color_define`);
      const look = (json: object) => asRecord(asRecord((general(json)['define_templates'] as JsonObject[])[0]['template_value'])['appearance'])['graphic_defaults'];

      expect(look(draft())).toMatchObject({ snake: { head: { default_graphic: {} } } });
      await settle();
      await click(`${id}_cancel`);

      expect(look(draft())).toBeUndefined();
    });

    it('leaves the model as it was when a section throws', async () => {
      setSpeed(20);
      await settle();
      const before = model();
      const failing = { ...context().unsavedSections()[0], write: () => { throw new Error('broken'); } };

      expect(() => context().draft(adventure(), [...context().unsavedSections(), failing])).toThrow('broken');

      expect(model()).toBe(before);
      expect(general(draft())['game_speed']).toBe(20);
    });

    it('shows no value of the draft when the option of a quantity changes afterwards', async () => {
      const [, editFruit] = edits.find(([kind]) => kind === 'the fruit required')!;
      const [, editEnemies] = edits.find(([kind]) => kind === 'the enemy quantities')!;
      await editFruit();
      await editEnemies();
      await settle();
      draft();
      for (const quantity of [range('_normal'), within(RangeDetailsComponent, each => each.rangeQuantity() === editor().section().fruitRequired)]) {
        quantity.changeSelectedOption(eSelectButton.Range);
        await settle();
        expect([quantity.minValue, quantity.maxValue]).toEqual([null, null]);
      }
    });
  });

  it('leaves no wall of the draft in a new board turned off and on again', async () => {
    await open();
    await click(rows()[1]);
    await mapTab('General Device Config');
    await click('[id^="defineBoardParametersCheckBox"]');
    within(BoardGridComponent).cellClick.emit({ i: 3, j: 3 });
    await settle();
    expect((asRecord(mapOf(draft(), 1)['general'])['walls'] as number[][])[3][3]).toBe(1);

    await click('[id^="defineBoardParametersCheckBox"]');
    await click('[id^="defineBoardParametersCheckBox"]');

    expect(walls().board.display.flat().every(cell => cell === 0)).toBe(true);
  });

  describe('from the editor', () => {
    const dialog = () => element.querySelector<HTMLElement>('app-map-test-dialog')!;
    const accept = () => button(dialog(), '.accept-button');
    const notice = () => dialog().querySelector('.unsaved-sections')?.textContent?.trim() ?? null;
    const played = async () => asRecord(await play.mock.calls.at(-1)![0]());
    /** Turns a section's game speed into one it does not accept. */
    const invalidate = (key: string) => {
      editor(key).hostGroup().setErrors({ wrong: true });
      editor(key).form.markAsDirty();
    };

    it('plays the changes of every section and names them, and saves nothing (Changes in other sections, Two sections)', async () => {
      await open();
      setSpeed(33, 'general');
      await openMap();
      within(BoardGridComponent).cellClick.emit({ i: 3, j: 3 });
      await settle();
      await mapTab('Mobile Config');
      expect(button(mapHost(), '.test-tab-button').disabled).toBe(false);

      await click(button(mapHost(), '.test-tab-button'));
      expect(notice()).toBe('Includes unsaved changes in: Global parameters: General Device, General Device Config.');
      await click(accept());

      const json = await played();
      expect(asRecord(asRecord(json['general_configurations'])['general'])['game_speed']).toBe(33);
      expect((general(json)['walls'] as number[][])[3][3]).toBe(1);
      expect(updateAdventure).not.toHaveBeenCalled();

      // saving one of them stores only its changes (Saving after a test)
      await click(button(globalHost(), '.save-section'));
      const stored = updateAdventure.mock.calls[0][3] as object;
      expect((general(stored)['walls'] as number[][])[3][3]).toBe(0);
      expect(context().unsavedSections().map(section => section.label)).toEqual(['General Device Config']);
    });

    it('says nothing when everything is saved (Everything saved)', async () => {
      await open();
      await openMap();
      await click(button(mapHost(), '.test-tab-button'));
      expect(notice()).toBeNull();
      expect(dialog().querySelector('.unsaved-model')).toBeNull();
      expect(accept().disabled).toBe(false);
    });

    it('goes back to the saved value on Cancel after a test (Cancelling after a test)', async () => {
      await open();
      await openMap();
      setSpeed(20);
      await settle();
      await click(button(mapHost(), '.test-tab-button'));
      await click(accept());
      expect(general(await played())['game_speed']).toBe(20);

      expect(button(mapHost(), '.save-section').disabled).toBe(false);
      await click(button(mapHost(), '.cancel-section'));
      expect(editor().numberGroup(field('game_speed')).controls.value.value).toBe(11);
    });

    it('offers a variable that is not saved yet (New variable)', async () => {
      await open();
      await openMap();
      editor().eventActions().on_start.add(Action.load({ global_condition_name: 'keys', set_value: { add_to_value: 1 } })!);
      editor().markEdited();
      await settle();

      await click(button(mapHost(), '.test-tab-button'));

      expect(dialog().querySelector('#map-test-keys')).not.toBeNull();
    });

    it('expands the draft when it uses library templates', async () => {
      await open({ ...configuration, custom_maps: [{ ...configuration.custom_maps[1], general: { game_speed: 11, on_start: { user_template: 'u1' } } }] });
      await openMap();
      expandConfiguration.mockClear();
      setSpeed(20);
      await settle();

      await click(button(mapHost(), '.test-tab-button'));

      expect(expandConfiguration).toHaveBeenCalledOnce();
      expect(general(expandConfiguration.mock.calls[0][1])['game_speed']).toBe(20);
      // the expansion is answered later
      await settle();
      await click(accept());
      expect((await played())['expanded']).toBe(true);
    });

    it('names a section with values that cannot be saved, and does not start (Invalid value in another tab)', async () => {
      await open();
      await openMap();
      await mapTab('Desktop Config');
      invalidate('map_desktop');
      await settle();
      await mapTab('General Device Config');
      const make = vi.spyOn(context(), 'draft');

      await click(button(mapHost(), '.test-tab-button'));

      expect(dialog().querySelector('.invalid-sections')!.textContent).toContain('Desktop Config');
      expect(accept().disabled).toBe(true);
      expect(make).not.toHaveBeenCalled();
    });

    it('tests another map without the changes of the selected one, valid or not (Another map, Invalid value in a map that is not tested)', async () => {
      await open();
      await openMap();
      setSpeed(20);
      await settle();
      const testOther = async () => {
        await click(rows()[1].querySelector<HTMLElement>('.test-button')!);
        expect(notice()).toBeNull();
        expect(accept().disabled).toBe(false);
        await click(accept());
        expect((await played())['custom_maps']).toEqual([{}, expect.objectContaining({ name: 'b' })]);
      };
      await testOther();
      invalidate('map_general');
      await settle();
      await testOther();

      // and the selected one, from the list, with them
      await click(rows()[0].querySelector<HTMLElement>('.test-button')!);
      expect(dialog().querySelector('.invalid-sections')).not.toBeNull();
    });

    it('plays the changes that could not be stored (Save failed)', async () => {
      await open();
      await openMap();
      setSpeed(20);
      await settle();
      updateAdventure.mockReturnValueOnce(throwError(() => new Error('down')));
      await click(button(mapHost(), '.save-section'));

      await click(button(mapHost(), '.test-tab-button'));

      expect(dialog().querySelector('.unsaved-model')!.textContent).toContain('Includes changes that are not saved.');
      await click(accept());
      expect(general(await played())['game_speed']).toBe(20);
    });
  });
});
