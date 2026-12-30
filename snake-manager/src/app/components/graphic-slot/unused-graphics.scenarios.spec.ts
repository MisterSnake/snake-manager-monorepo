import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { sampleGraphic, stubEngine } from '../../../testing/graphics';
import { testImports, testProviders } from '../../../testing/test-setup';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { GraphicSlot } from '../../models/sectionGraphics';
import { TemplateDefinition, TemplateLibrary } from '../../models/templateLibrary';
import { AdventureService } from '../../services/adventure.service';
import { JsonObject, asRecord } from '../../utils';
import { AdventureContext } from '../../variables/adventure-context';
import { EditAdventureComponent } from '../edit-adventure/edit-adventure.component';
import { SectionContext } from '../section-parameters/section-context';
import { GraphicSlotComponent } from './graphic-slot.component';

const url = `${environment.baseUrl}/graphic-generations`;
// without inner templates, which only the API expands
const graphic = (type: string, name: string) => ({ ...sampleGraphic(type), name, template: { animation: [{ sphere: { size: 10 } }] }, inner_templates: [], parameter_info: [] });
const generation = (id: string, ...graphics: ReturnType<typeof graphic>[]) => ({
  _id: id, status: 'ready', types: graphics.map(({ template_type }) => template_type), animated: true, description: '', free_retries: 2,
  started_at: '2026-12-23T10:00:00.000Z', ready_at: '2026-12-23T10:01:00.000Z', graphics
});
const lava = generation('l', graphic('graphic_wall', 'Lava'));
const snake = generation('s', graphic('graphic_snake_head', 'Dragon'), graphic('graphic_snake_body', 'Dragon body'));

/** With the real editor: the adventure's general section is edited and saved. */
describe('Choosing an unused graphic (spec: graphic-generation)', () => {
  let fixture: ComponentFixture<EditAdventureComponent>;
  let element: HTMLElement;
  let http: HttpTestingController;
  let updateAdventure: ReturnType<typeof vi.fn<(id: string, name: null, description: null, configuration: object) => Observable<unknown>>>;

  async function open(general: JsonObject = {}) {
    updateAdventure = vi.fn(() => of({}));
    TestBed.configureTestingModule({
      imports: [...testImports],
      providers: [...testProviders, { provide: EngineLoaderService, useValue: stubEngine().loader },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'abc' })), snapshot: {} } },
        { provide: AdventureService, useValue: {
          getStoredAdventure: () => of({ _id: 'abc', name: 'A', description: '', configuration: { general_configurations: { general } } }), updateAdventure
        } }]
    });
    http = TestBed.inject(HttpTestingController);
    vi.stubGlobal('confirm', vi.fn(() => true));
    fixture = TestBed.createComponent(EditAdventureComponent);
    element = fixture.nativeElement;
    await settle();
    await click('#general_graphicsToggle');
    await click('#general_graphics_elementsToggle');
    await click('#general_graphics_wallsToggle');
  }
  afterEach(() => vi.unstubAllGlobals());

  async function settle() {
    for (let i = 0; i < 4; i++) {
      fixture.detectChanges();
      await new Promise(resolve => setTimeout(resolve));
    }
    fixture.detectChanges();
  }
  async function click(target: string | HTMLElement) {
    const button = typeof target === 'string' ? element.querySelector<HTMLElement>(target) : target;
    if (button === null) {
      throw new Error(`no ${String(target)}`);
    }
    button.click();
    await settle();
  }
  const panel = () => element.querySelector('app-edit-adventure-parameters')!;
  const button = (text: string) => Array.from(panel().querySelectorAll<HTMLButtonElement>('app-section-actions button')).find(item => item.textContent?.trim() === text)!;
  /** Opens the chooser of a place, with these unused graphics. */
  async function chooser(place: string, type: string, ...items: object[]) {
    await click(`#general_graphics_${place}_choose`);
    http.expectOne(`${url}?page=1&type=${type}`).flush({ items, page: 1, totalPages: 1 });
    await settle();
    return Array.from(element.querySelectorAll<HTMLButtonElement>('.unused-option'));
  }
  const saved = () => asRecord(asRecord(asRecord(updateAdventure.mock.lastCall![3])['general_configurations'])['general']);
  const names = (section: JsonObject) => ((section['define_templates'] ?? []) as JsonObject[]).map(entry => entry['template_name']);
  const wallOf = (section: JsonObject) => asRecord(asRecord(asRecord(section['appearance'])['graphic_defaults'])['walls'])['entity'];
  const used = (id: string) => http.match({ method: 'POST', url: `${url}/${id}/used` });

  it('copies it to the section and uses it, and it leaves the list once saved (Chosen and saved)', async () => {
    await open();
    const [option] = await chooser('walls_entity', 'graphic_wall', lava);
    expect(option.textContent).toContain('Lava');
    await click(option);
    expect(element.querySelector('.graphic-slot-name')!.textContent).toBe('Lava');
    expect(used('l')).toEqual([]);
    await click(button('Save Changes'));
    expect(names(saved())).toEqual(['Lava']);
    expect(wallOf(saved())).toEqual({ template: 'Lava' });
    // where it comes from is not saved
    expect(JSON.stringify(saved())).not.toMatch(/origin|"l"/);
    const [request] = used('l');
    expect(request.request.body).toEqual({ types: ['graphic_wall'] });
    request.flush(null);
    await settle();
    // told once
    await click('#general_graphics_walls_entity_clear');
    await click(button('Save Changes'));
    expect(updateAdventure).toHaveBeenCalledTimes(2);
    expect(used('l')).toEqual([]);
  });

  it('stays unused when the changes are cancelled, and is offered again (Chosen and cancelled)', async () => {
    await open();
    await click((await chooser('walls_entity', 'graphic_wall', lava))[0]);
    await click(button('Cancel'));
    expect(await chooser('walls_entity', 'graphic_wall', lava)).toHaveLength(1);
    await click('#general_graphics_walls_entity_choose');
    await click('#general_graphics_wallsToggle');
    panel().querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    await settle();
    await click(button('Save Changes'));
    expect(updateAdventure).toHaveBeenCalledOnce();
    expect(names(saved())).toEqual([]);
    expect(used('l')).toEqual([]);
  });

  it('stays unused when its template is removed before saving (Template removed before saving)', async () => {
    await open();
    await click((await chooser('walls_entity', 'graphic_wall', lava))[0]);
    await click('#general_graphics_walls_entity_clear');
    await click('#general_tpl_0_remove');
    await click(button('Save Changes'));
    expect(names(saved())).toEqual([]);
    expect(used('l')).toEqual([]);
  });

  it('stays unused while the adventure could not be saved, and leaves the list when it is', async () => {
    await open();
    await click((await chooser('walls_entity', 'graphic_wall', lava))[0]);
    updateAdventure.mockReturnValueOnce(throwError(() => new Error('down')));
    await click(button('Save Changes'));
    expect(used('l')).toEqual([]);
    await click('#general_graphics_walls_entity_clear');
    await click(button('Save Changes'));
    expect(used('l')).toHaveLength(1);
  });

  it('keeps the template when the list cannot be updated (The list cannot be updated)', async () => {
    await open();
    await click((await chooser('walls_entity', 'graphic_wall', lava))[0]);
    await click(button('Save Changes'));
    used('l')[0].error(new ProgressEvent('error'));
    await settle();
    expect(element.querySelector('.graphic-slot-name')!.textContent).toBe('Lava');
    expect(element.querySelector<HTMLInputElement>('#general_tpl_0_name')!.value).toBe('Lava');
  });

  it('takes only the head of a snake (Only the head)', async () => {
    await open();
    await click((await chooser('snake_head', 'graphic_snake_head', snake))[0]);
    // the body is still offered in its place
    expect(await chooser('snake_body', 'graphic_snake_body', snake)).toHaveLength(1);
    await click(button('Save Changes'));
    expect(names(saved())).toEqual(['Dragon']);
    expect(used('s').map(({ request }) => request.body as unknown)).toEqual([{ types: ['graphic_snake_head'] }]);
  });

  it('gives the copy a free name (Name taken in the map)', async () => {
    const own = (name: string) => ({ template_name: name, _editor: { kind: 'graphic_wall' }, template_value: { animation: [] } });
    await open({ define_templates: [own('Lava'), own('Lava 2')] });
    await click((await chooser('walls_entity', 'graphic_wall', lava))[0]);
    expect(element.querySelector('.graphic-slot-name')!.textContent).toBe('Lava 3');
  });

  it('is not offered twice in the section, nor one the engine refuses', async () => {
    const moving = { ...lava, _id: 'm', animated: false, graphics: [{ ...lava.graphics[0], template: { duration: 2, animation: [] } }] };
    await open();
    const options = await chooser('walls_entity', 'graphic_wall', lava, moving);
    expect(options.map(option => option.getAttribute('data-generation'))).toEqual(['l']);
    await click(options[0]);
    expect(await chooser('walls_entity', 'graphic_wall', lava)).toHaveLength(0);
  });

  it('is not offered outside an adventure', async () => {
    TestBed.configureTestingModule({
      imports: [...testImports], providers: [...testProviders, SectionContext, { provide: EngineLoaderService, useValue: stubEngine().loader }]
    });
    http = TestBed.inject(HttpTestingController);
    const alone = TestBed.createComponent(GraphicSlotComponent);
    for (const [name, value] of Object.entries({ slot: new GraphicSlot(), kind: 'graphic_wall', label: 'Walls', key: 'w' })) {
      alone.componentRef.setInput(name, value);
    }
    alone.detectChanges();
    (alone.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('#w_choose')!.click();
    alone.detectChanges();
    http.expectNone(request => request.url === url);
  });

  it('finds the map a graphic was copied to by its id, wherever it is when saved', () => {
    TestBed.configureTestingModule({ providers: [...testProviders, AdventureContext, { provide: EngineLoaderService, useValue: stubEngine().loader }] });
    const context = TestBed.inject(AdventureContext);
    context.update({ custom_maps: [{ _editor: { id: 'A' } }, { _editor: { id: 'B' } }] });
    const library = new TemplateLibrary();
    const copy = TemplateDefinition.create('Lava', 'graphic_wall', {});
    copy.origin = { generation: 'l', type: 'graphic_wall' };
    library.definitions.push(copy);
    context.useGraphicsOnSave({ mapIndex: 1, device: 'mobile' }, library);
    const mobile = { define_templates: library.getSnakeParams() };
    expect(context.takeUsedGraphics({ custom_maps: [{ _editor: { id: 'A' }, mobile }] })).toEqual([]);
    expect(context.takeUsedGraphics({ custom_maps: [{ _editor: { id: 'B' }, mobile }, { _editor: { id: 'A' } }] })).toEqual([copy.origin]);
    expect(context.takeUsedGraphics({ custom_maps: [{ _editor: { id: 'B' }, mobile }] })).toEqual([]);
  });
});
