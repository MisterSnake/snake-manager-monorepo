import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ToastrService } from 'ngx-toastr';
import { NEVER, Observable, Subject, of, throwError } from 'rxjs';
import { stubVisibility } from '../../../testing/visibility';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import type { SnakeEngine } from '../../engine/engine-loader.service';
import { WHOLE_MAP } from '../../engine/picture-framing';
import { PreviewImageInfo } from '../../models/adventureDto';
import { mapFingerprint } from '../../models/previewedMap';
import { AdventureService } from '../../services/adventure.service';
import { AdventureContext, UnsavedSection } from '../../variables/adventure-context';
import { asRecord } from '../../utils';
import { PreviewImagesComponent } from './preview-images.component';

const map = (id: string, name: string, general: object = {}) => ({ name, _editor: { id }, general });
const CAVE = map('a', 'Cave', { walls: 1 });
const LAKE = map('b', 'Lake', { walls: 2 });
const ADVENTURE = { custom_maps: [CAVE, LAKE] };

const resolve = ((configuration: unknown, { mapa = 1 } = {}) => {
  const { general_configurations = {}, custom_maps = [] } = asRecord(configuration) as { general_configurations?: object; custom_maps?: unknown[] };
  return { general_configurations, custom_map: custom_maps[mapa - 1] ?? null };
}) as unknown as SnakeEngine['resolverConfiguracion'];

interface Answer {
  previews: PreviewImageInfo[];
}

describe('PreviewImagesComponent (spec: adventure-preview-image)', () => {
  const draw = vi.fn<SnakeEngine['dibujarMapa']>();
  const toastr = { error: vi.fn(), warning: vi.fn() };
  const adventures = {
    storePreviewImage: vi.fn<(id: string, image: Blob, info: Omit<PreviewImageInfo, 'version'>, version?: string) => Observable<Answer>>(),
    useAsCover: vi.fn<(id: string, version: string) => Observable<Answer>>(),
    deletePreviewImage: vi.fn<(id: string, version: string) => Observable<Answer>>(),
    getPreviewImage: vi.fn<(id: string, version: string) => Observable<Blob>>(),
    expandConfiguration: vi.fn()
  };
  const loader = {
    loadMapPictures: vi.fn<() => Promise<SnakeEngine['dibujarMapa'] | null>>(),
    supports: vi.fn<() => Promise<boolean>>(),
    apiVersion: '1.11.0' as string | null,
    loadGraphicsTools: () => Promise.resolve({ resolverConfiguracion: resolve, variablesIniciales: () => ({ map_x_dimension: columns }) }),
    loadConfigurationTools: () => Promise.resolve(null),
    warnIfUnsupported: () => Promise.resolve()
  };
  /** Of every map. */
  let columns: number;
  let visibility: ReturnType<typeof stubVisibility>;
  let fixture: ComponentFixture<PreviewImagesComponent>;
  let element: HTMLElement;
  let context: AdventureContext;
  /** What the server has. */
  let server: PreviewImageInfo[];
  const changed = vi.fn<(previews: PreviewImageInfo[]) => void>();

  beforeEach(() => {
    vi.resetAllMocks();
    visibility = stubVisibility();
    vi.spyOn(console, 'error').mockImplementation(() => { /* the failures these specs cause */ });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ fillRect() { /* nothing */ }, drawImage() { /* nothing */ } } as unknown as null);
    columns = 20;
    draw.mockImplementation((board, _configuration, { ancho = 0, alto = 0 } = {}) => {
      board.width = ancho;
      board.height = alto;
    });
    let pictures = 0;
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(done => done(new Blob([`picture ${++pictures}`], { type: 'image/webp' })));
    loader.loadMapPictures.mockResolvedValue(draw);
    loader.supports.mockResolvedValue(true);
    loader.apiVersion = '1.11.0';
    adventures.getPreviewImage.mockImplementation((_id, version) => of(new Blob([version], { type: 'image/webp' })));
    let versions = 0;
    const answer = (previews: PreviewImageInfo[]) => of({ previews: server = previews });
    adventures.storePreviewImage.mockImplementation((_id, _image, info, version) => {
      const stored = { version: `new${++versions}`, ...info };
      return answer(version === undefined ? [...server, stored] : server.map(image => image.version === version ? stored : image));
    });
    adventures.useAsCover.mockImplementation((_id, version) =>
      answer([...server.filter(image => image.version === version), ...server.filter(image => image.version !== version)]));
    adventures.deletePreviewImage.mockImplementation((_id, version) => answer(server.filter(image => image.version !== version)));
    TestBed.configureTestingModule({
      providers: [
        AdventureContext,
        { provide: EngineLoaderService, useValue: loader },
        { provide: AdventureService, useValue: adventures },
        { provide: ToastrService, useValue: toastr }
      ]
    });
    context = TestBed.inject(AdventureContext);
  });
  afterEach(() => {
    visibility.restore();
    vi.restoreAllMocks();
  });

  async function settle() {
    for (let i = 0; i < 4; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
      await new Promise(resolve => setTimeout(resolve, 20)); // a painted frame
    }
    fixture.detectChanges();
  }

  /** What loading or saving the adventure does in the editor. */
  function save(configuration: object) {
    context.setStored(configuration);
    context.saved.set(configuration);
    void context.refresh(configuration);
  }

  async function open(preview: PreviewImageInfo | PreviewImageInfo[] | null = null, configuration: object = ADVENTURE, published = false) {
    server = preview === null ? [] : [preview].flat();
    save(configuration);
    fixture = TestBed.createComponent(PreviewImagesComponent);
    element = fixture.nativeElement;
    fixture.componentRef.setInput('adventureId', 'adventure');
    fixture.componentRef.setInput('previews', server);
    fixture.componentRef.setInput('published', published);
    fixture.componentInstance.changed.subscribe(previews => {
      changed(previews);
      fixture.componentRef.setInput('previews', previews);
    });
    fixture.detectChanges();
    visibility.show(element);
    await settle();
  }

  const fingerprint = (index: number, configuration: object = ADVENTURE) => mapFingerprint(resolve, configuration, index);
  /** The address of the stored image on screen, or 'proposal'. */
  const image = () => element.querySelector('.frame canvas') !== null ? 'proposal' : element.querySelector('.frame img')?.getAttribute('src') ?? null;
  const url = (text: string) => `data:image/webp;base64,${btoa(text)}`;
  const button = (name: string) => element.querySelector<HTMLButtonElement>(`.${name}-image`);
  const select = () => element.querySelector<HTMLSelectElement>('select')!;
  const shownMap = () => select().selectedOptions[0]?.textContent;
  const notice = (name: string) => element.querySelector(`.notice--${name}`)?.textContent?.trim();
  async function press(name: string) {
    button(name)!.click();
    await settle();
  }
  async function choose(label: string) {
    const option = Array.from(select().options).find(entry => entry.textContent === label)!;
    select().value = option.value;
    select().dispatchEvent(new Event('change'));
    await settle();
  }

  it('asks for nothing until the panel is opened', async () => {
    save(ADVENTURE);
    fixture = TestBed.createComponent(PreviewImagesComponent);
    element = fixture.nativeElement;
    fixture.componentRef.setInput('adventureId', 'adventure');
    fixture.componentRef.setInput('previews', [{ version: 'v1', fingerprint: '' }]);
    fixture.componentRef.setInput('published', false);
    await settle();
    expect(adventures.getPreviewImage).not.toHaveBeenCalled();
    expect(loader.supports).not.toHaveBeenCalled();
  });

  describe('generating', () => {
    it('proposes a picture of the first map, without storing it (spec: First image, No choice)', async () => {
      await open();
      expect(element.textContent).toContain('No images yet');
      expect(shownMap()).toBe('First map');
      expect(button('generate')!.textContent).toBe('Generate image');

      await press('generate');
      expect(draw).toHaveBeenCalledExactlyOnceWith(expect.anything(), ADVENTURE, { mapa: 1, dispositivo: 'desktop', ancho: 3200, alto: 2000 });
      expect(image()).toBe('proposal');
      expect(element.querySelector('.tag')?.textContent).toBe('Not saved yet');
      expect(adventures.storePreviewImage).not.toHaveBeenCalled();
    });

    it('replaces the proposal with another one (spec: Another version)', async () => {
      await open();
      await press('generate');
      expect(button('generate')!.textContent).toBe('Generate again');
      await press('generate');
      expect(draw).toHaveBeenCalledTimes(2);
      expect(image()).toBe('proposal');
    });

    it('draws a generated map for an adventure without maps (spec: Adventure without maps)', async () => {
      await open(null, {});
      expect(Array.from(select().options, option => option.textContent)).toEqual(['First map']);
      await press('generate');
      expect(draw).toHaveBeenCalledWith(expect.anything(), {}, expect.objectContaining({ mapa: 1 }));
      expect(image()).not.toBeNull();
    });

    it('draws the chosen map, and choosing alone changes no image', async () => {
      await open({ version: 'v1', fingerprint: await fingerprint(0) });
      await choose('2. Lake');
      expect(draw).not.toHaveBeenCalled();
      expect(image()).toBe(url('v1'));
      await press('generate');
      expect(draw).toHaveBeenCalledWith(expect.anything(), ADVENTURE, expect.objectContaining({ mapa: 2 }));
      await press('use');
      expect(adventures.storePreviewImage.mock.calls[0][2]).toEqual({ map_id: 'b', fingerprint: await fingerprint(1) });
    });

    it('says so meanwhile and accepts nothing else (spec: Waiting)', async () => {
      await open();
      let ready: (value: SnakeEngine['dibujarMapa']) => void = () => { /* set below */ };
      loader.loadMapPictures.mockReturnValue(new Promise(resolve => ready = resolve));
      button('generate')!.click();
      fixture.detectChanges();
      await settle();
      expect(element.querySelector('[role="status"]')?.textContent).toBe('Drawing the map…');
      expect([select().disabled, button('generate')!.disabled]).toEqual([true, true]);

      ready(draw);
      await settle();
      expect(element.querySelector('[role="status"]')?.textContent).toBe('');
      expect([select().disabled, button('generate')!.disabled]).toEqual([false, false]);
    });

    it('shows the message before the drawing blocks the page', async () => {
      await open();
      let shown: string | null | undefined;
      draw.mockImplementation(() => { shown = element.querySelector('[role="status"]')?.textContent; });
      await press('generate');
      expect(shown).toBe('Drawing the map…');
    });

    it('goes back to the image it had when it cannot be drawn (spec: It cannot be drawn)', async () => {
      await open({ version: 'v1', fingerprint: '' });
      draw.mockImplementation(() => { throw new Error('no'); });
      await press('generate');
      expect(toastr.error).toHaveBeenCalledOnce();
      expect(image()).toBe(url('v1'));
      expect(button('generate')!.disabled).toBe(false);
    });

    it('fails with a message when the templates cannot be read, and tries again', async () => {
      const withTemplate = { custom_maps: [map('a', 'Cave', { fruit_list: [{ user_template: 'x' }] })] };
      context.adventureId = 'adventure';
      adventures.expandConfiguration.mockReturnValue(throwError(() => new Error('no')));
      await open(null, withTemplate);
      await press('generate');
      expect(toastr.error).toHaveBeenCalledOnce();
      adventures.expandConfiguration.mockReturnValue(of({ configuration: { custom_maps: [CAVE] } }));
      await press('generate');
      expect(draw).toHaveBeenCalledExactlyOnceWith(expect.anything(), { custom_maps: [CAVE] }, expect.anything());
    });
  });

  describe('accepting', () => {
    it('stores the picture and shows it as the image (spec: Accepting)', async () => {
      await open();
      await press('generate');
      await press('use');
      const [id, file, info, version] = adventures.storePreviewImage.mock.calls[0];
      expect([id, await file.text(), info, version]).toEqual(['adventure', 'picture 1', { fingerprint: await fingerprint(0) }, undefined]);
      expect(changed).toHaveBeenCalledExactlyOnceWith([{ version: 'new1', fingerprint: await fingerprint(0) }]);
      expect(image()).toBe(url('picture 1'));
      expect(element.querySelector('.tag')).toBeNull();
      expect(adventures.getPreviewImage).not.toHaveBeenCalled();
    });

    it('goes back to the stored image with Cancel (spec: Cancelling)', async () => {
      await open({ version: 'v1', fingerprint: '' });
      await press('generate');
      expect(image()).toBe('proposal');
      await press('cancel');
      expect(image()).toBe(url('v1'));
      expect(adventures.storePreviewImage).not.toHaveBeenCalled();
    });

    it('keeps the proposal when it is not stored (spec: Storing fails)', async () => {
      await open();
      await press('generate');
      adventures.storePreviewImage.mockReturnValueOnce(throwError(() => new Error('no')));
      await press('use');
      expect(toastr.error).toHaveBeenCalledOnce();
      expect(changed).not.toHaveBeenCalled();
      expect(image()).toBe('proposal');
      await press('use');
      expect(changed).toHaveBeenCalledOnce();
    });

    it('accepts nothing else while it is sent', async () => {
      await open();
      await press('generate');
      adventures.storePreviewImage.mockReturnValue(NEVER);
      await press('use');
      expect([button('use')!.disabled, button('generate')!.disabled, button('cancel')!.disabled, select().disabled]).toEqual([true, true, true, true]);
      expect(element.querySelector('[role="status"]')?.textContent).toBe('Saving…');
    });

    it('drops the answer for an adventure that is no longer on screen', async () => {
      await open();
      await press('generate');
      const answer = new Subject<Answer>();
      adventures.storePreviewImage.mockReturnValue(answer);
      await press('use');
      fixture.componentRef.setInput('adventureId', 'another');
      await settle();
      expect([image(), button('generate')!.disabled]).toEqual([null, false]);
      answer.next({ previews: [{ version: 'new', fingerprint: '' }] });
      answer.complete();
      await settle();
      expect(changed).not.toHaveBeenCalled();
    });
  });

  describe('the area of the map (spec: Area of the map in the image)', () => {
    const zoom = () => element.querySelector<HTMLInputElement>('.zoom');
    const framing = () => fixture.componentInstance.framing();
    async function setZoom(value: number) {
      zoom()!.value = String(value);
      zoom()!.dispatchEvent(new Event('input'));
      await settle();
    }

    it('starts whole with a small map and zoomed with a large one (spec: Small map, Large map)', async () => {
      await open();
      expect(zoom()).toBeNull();
      await press('generate');
      expect([framing(), element.querySelector<HTMLButtonElement>('.whole-map')!.disabled]).toEqual([WHOLE_MAP, true]);
      await press('cancel');
      columns = 40;
      await press('generate');
      expect(framing()).toEqual({ zoom: 1.6, x: 0.5, y: 0.5 });
      element.querySelector<HTMLButtonElement>('.whole-map')!.click();
      await settle();
      expect(framing()).toEqual(WHOLE_MAP);
    });

    it('stores what is on screen without drawing the map again (spec: Part of a map)', async () => {
      const drawImage = vi.fn();
      vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue({ fillRect() { /* nothing */ }, drawImage } as unknown as null);
      await open();
      await press('generate');
      await setZoom(2);
      element.querySelector('canvas')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
      await settle();
      const [, ...shown] = drawImage.mock.lastCall!;
      expect(shown).toEqual([-360, -250, 1600, 1000]);
      drawImage.mockClear();
      await press('use');
      expect(drawImage.mock.calls[0].slice(1)).toEqual(shown);
      expect(draw).toHaveBeenCalledOnce();
    });

    it('keeps the area in another version of the same map, not of another (spec: Another version of the same map)', async () => {
      await open();
      await press('generate');
      await setZoom(3);
      await press('generate');
      expect(framing().zoom).toBe(3);
      await choose('2. Lake');
      await press('generate');
      expect(framing().zoom).toBe(1);
    });

    it('cannot be changed while it is sent, and stays after a failure', async () => {
      await open();
      await press('generate');
      await setZoom(2);
      const answer = new Subject<Answer>();
      adventures.storePreviewImage.mockReturnValueOnce(answer);
      await press('use');
      expect(zoom()!.disabled).toBe(true);
      answer.error(new Error('no'));
      await settle();
      expect([zoom()!.disabled, framing().zoom]).toEqual([false, 2]);
    });

    it('says so when the browser cannot make the file', async () => {
      await open();
      await press('generate');
      vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementationOnce(done => done(null));
      await press('use');
      expect(toastr.error).toHaveBeenCalledOnce();
      expect([image(), button('use')!.disabled]).toEqual(['proposal', false]);
      expect(adventures.storePreviewImage).not.toHaveBeenCalled();
    });
  });

  describe('several images (spec: Several images)', () => {
    const stored = (version: string, map_id?: string): PreviewImageInfo => ({ version, fingerprint: '', ...(map_id && { map_id }) });
    const three = () => [stored('v1'), stored('v2', 'b'), stored('v3', 'a')];
    const thumbs = () => Array.from(element.querySelectorAll<HTMLButtonElement>('.thumb:not(.thumb--add)'));
    const add = () => element.querySelector<HTMLButtonElement>('.thumb--add');
    const order = () => thumbs().map(thumb => thumb.querySelector('img')?.getAttribute('src'));
    async function click(button: HTMLElement) {
      button.click();
      await settle();
    }

    it('shows the cover first, and another one with its map when it is chosen', async () => {
      await open(three());
      expect(order()).toEqual([url('v1'), url('v2'), url('v3')]);
      expect(thumbs().map(thumb => thumb.querySelector('.cover') !== null)).toEqual([true, false, false]);
      expect([image(), shownMap(), button('cover')]).toEqual([url('v1'), 'First map', null]);
      await click(thumbs()[1]);
      expect([image(), shownMap()]).toEqual([url('v2'), '2. Lake']);
      expect(element.querySelector('.count')?.textContent).toBe('3 of 5 images');
    });

    it('adds one at the end (spec: Adding images)', async () => {
      await open(three().slice(0, 2));
      await click(add()!);
      expect([image(), button('generate')!.textContent, button('delete')]).toEqual([null, 'Generate image', null]);
      await press('generate');
      await press('use');
      expect(adventures.storePreviewImage.mock.calls[0][3]).toBeUndefined();
      expect(order()).toEqual([url('v1'), url('v2'), url('picture 1')]);
      expect([image(), thumbs()[2].getAttribute('aria-pressed')]).toEqual([url('picture 1'), 'true']);
    });

    it('offers no more than 5 (spec: Limit)', async () => {
      await open([...three(), stored('v4')]);
      await click(add()!);
      await press('generate');
      await press('use');
      expect([thumbs().length, add()]).toEqual([5, null]);
      expect(button('generate')!.textContent).toBe('Generate again');
    });

    it('says that there are 5 when the server refuses another', async () => {
      await open(three());
      await click(add()!);
      await press('generate');
      adventures.storePreviewImage.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409, error: { code: 'preview_images_full' } })));
      await press('use');
      expect(toastr.error.mock.calls[0][0]).toContain('up to 5 images');
      expect(image()).toBe('proposal');
    });

    it('generates one again in its place, with its map (spec: Generating one again)', async () => {
      await open(three());
      await click(thumbs()[1]);
      await press('generate');
      expect(draw.mock.calls[0][2]).toMatchObject({ mapa: 2 });
      // choosing another one now would lose the proposal
      expect([...thumbs(), add()!].every(thumb => thumb.disabled)).toBe(true);
      await press('use');
      expect(adventures.storePreviewImage.mock.calls[0][3]).toBe('v2');
      expect(order()).toEqual([url('v1'), url('picture 1'), url('v3')]);
      expect([image(), shownMap()]).toEqual([url('picture 1'), '2. Lake']);
    });

    it('uses another one as the cover and keeps it chosen (spec: Another cover)', async () => {
      await open(three());
      await click(thumbs()[2]);
      await press('cover');
      expect(adventures.useAsCover).toHaveBeenCalledExactlyOnceWith('adventure', 'v3');
      expect(order()).toEqual([url('v3'), url('v1'), url('v2')]);
      expect([image(), button('cover')]).toEqual([url('v3'), null]);
    });

    it('deletes one after asking (spec: Deleting one)', async () => {
      await open(three());
      await press('delete');
      expect(adventures.deletePreviewImage).not.toHaveBeenCalled();
      await click(element.querySelector<HTMLElement>('.keep-image')!);
      expect(button('delete')).not.toBeNull();
      await press('delete');
      await click(element.querySelector<HTMLElement>('.confirm-delete')!);
      expect(adventures.deletePreviewImage).toHaveBeenCalledExactlyOnceWith('adventure', 'v1');
      expect([order(), image()]).toEqual([[url('v2'), url('v3')], url('v2')]);
    });

    it('does not delete the only one of a published adventure, and says why (spec: Only image of a published adventure)', async () => {
      await open(stored('v1'), ADVENTURE, true);
      expect(button('delete')!.disabled).toBe(true);
      expect(element.querySelector('#previewImageNeeded')?.textContent).toContain('at least one image');
      fixture.componentRef.setInput('published', false);
      await settle();
      expect(button('delete')!.disabled).toBe(false);
      await press('delete');
      await click(element.querySelector<HTMLElement>('.confirm-delete')!);
      expect(element.textContent).toContain('No images yet');
    });

    it('marks each image of a map that changed, also while another is shown (spec: Notice of an outdated image)', async () => {
      await open([{ version: 'v1', map_id: 'a', fingerprint: await fingerprint(0) }, { version: 'v2', map_id: 'b', fingerprint: await fingerprint(1) }]);
      save({ custom_maps: [CAVE, map('b', 'Lake', { walls: 9 })] });
      await settle();
      expect(thumbs().map(thumb => thumb.querySelector('.old') !== null)).toEqual([false, true]);
      expect(notice('outdated')).toBeUndefined();
      await click(thumbs()[1]);
      expect(notice('outdated')).toContain('The map has changed');
    });
  });

  describe('what is saved (spec: The image shows what is saved)', () => {
    it('says that unsaved changes are not in the image, and draws without them', async () => {
      await open();
      expect(notice('unsaved')).toBeUndefined();
      context.setUnsaved('section', { key: 'section' } as UnsavedSection);
      await settle();
      expect(notice('unsaved')).toContain('unsaved changes');
      await press('generate');
      expect(draw.mock.calls[0][1]).toEqual(ADVENTURE);
    });

    it('draws what the server has after a save that failed', async () => {
      await open();
      void context.refresh({ custom_maps: [LAKE] });
      context.saveFailed.set(true);
      await settle();
      expect(notice('unsaved')).toContain('unsaved changes');
      await press('generate');
      expect(draw.mock.calls[0][1]).toEqual(ADVENTURE);
    });
  });

  describe('the chosen map', () => {
    it('stays chosen in another place (spec: Maps in another order)', async () => {
      await open({ version: 'v1', map_id: 'a', fingerprint: await fingerprint(0) });
      expect(shownMap()).toBe('1. Cave');
      save({ custom_maps: [LAKE, CAVE] });
      await settle();
      expect(shownMap()).toBe('2. Cave');
      expect(notice('outdated')).toBeUndefined();
    });

    it('is the first one once deleted, with the stored image (spec: Chosen map deleted)', async () => {
      await open({ version: 'v1', map_id: 'b', fingerprint: await fingerprint(1) });
      save({ custom_maps: [CAVE] });
      await settle();
      expect(shownMap()).toBe('First map');
      expect(image()).toBe(url('v1'));
    });

    it('keeps a choice not generated yet when something is saved', async () => {
      await open({ version: 'v1', fingerprint: '' });
      await choose('2. Lake');
      save({ custom_maps: [CAVE, { ...LAKE, name: 'Sea' }] });
      await settle();
      expect(shownMap()).toBe('2. Sea');
    });
  });

  describe('the notice of an outdated image', () => {
    it('is shown when the map changes, and not with another map (spec: Map changed, Another map changed)', async () => {
      await open({ version: 'v1', fingerprint: await fingerprint(0) });
      expect(notice('outdated')).toBeUndefined();
      save({ custom_maps: [CAVE, map('b', 'Lake', { walls: 9 })] });
      await settle();
      expect(notice('outdated')).toBeUndefined();
      save({ custom_maps: [map('a', 'Cave', { walls: 9 }), LAKE] });
      await settle();
      expect(notice('outdated')).toContain('The map has changed');
      expect(button('generate')!.disabled).toBe(false);
      await press('generate');
      expect(notice('outdated')).toBeUndefined();
    });

    it('is shown with another first map (spec: Another first map)', async () => {
      await open({ version: 'v1', fingerprint: await fingerprint(0) });
      save({ custom_maps: [LAKE, CAVE] });
      await settle();
      expect(notice('outdated')).toBeDefined();
    });

    it('is shown when a template of the map changed (spec: Template changed)', async () => {
      const withTemplate = { custom_maps: [map('a', 'Cave', { fruit_list: [{ user_template: 'x' }] })] };
      const expanded = (y: number) => ({ custom_maps: [map('a', 'Cave', { fruit_list: [{ y }] })] });
      context.adventureId = 'adventure';
      adventures.expandConfiguration.mockReturnValue(of({ configuration: expanded(2) }));
      await open({ version: 'v1', fingerprint: await fingerprint(0, expanded(1)) }, withTemplate);
      expect(notice('outdated')).toBeDefined();
      // the expansion of the editor is used
      expect(adventures.expandConfiguration).toHaveBeenCalledOnce();
    });
  });

  describe('without an engine that draws maps (spec: Engine without pictures of maps)', () => {
    it('says why and shows the stored image', async () => {
      loader.supports.mockResolvedValue(false);
      loader.apiVersion = '1.10.0';
      await open({ version: 'v1', fingerprint: '' });
      expect(button('generate')!.disabled).toBe(true);
      expect(notice('unavailable')).toContain('The installed game cannot draw the image');
      expect(image()).toBe(url('v1'));
    });

    it('says it too when the game cannot be loaded', async () => {
      loader.supports.mockResolvedValue(false);
      loader.apiVersion = null;
      await open();
      expect(notice('unavailable')).toContain('could not be loaded');
    });
  });

  it('says when the stored image cannot be read', async () => {
    adventures.getPreviewImage.mockReturnValue(throwError(() => new Error('no')));
    await open({ version: 'v1', fingerprint: '' });
    expect(element.querySelector('.frame')?.textContent).toContain('The image could not be loaded.');
  });
});
