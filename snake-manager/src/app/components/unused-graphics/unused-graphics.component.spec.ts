import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BehaviorSubject, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { sampleGraphic, stubGraphics } from '../../../testing/graphics';
import { testImports, testProviders } from '../../../testing/test-setup';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import type { ProblemaGrafica } from '../../engine/snake-engine';
import { AuthService } from '../../services/auth.service';
import { GraphicGenerationService } from '../../services/graphic-generation.service';
import { LibraryNewsService } from '../../services/library-news.service';
import { UnusedGraphicsComponent } from './unused-graphics.component';

const url = `${environment.baseUrl}/graphic-generations`;
const library = `${environment.baseUrl}/user-templates`;
const news = `${environment.baseUrl}/library-news`;

const graphic = (type: string, name: string) => ({ ...sampleGraphic(type), name });
const ready = (id: string, day: string, ...graphics: ReturnType<typeof graphic>[]) => ({
  _id: id, status: 'ready', types: graphics.map(({ template_type }) => template_type), animated: true, description: 'asked', free_retries: 2,
  started_at: `2026-12-${day}T10:00:00.000Z`, ready_at: `2026-12-${day}T10:01:00.000Z`, graphics
});
const ghost = ready('g2', '22', graphic('graphic_enemy', 'Ghost'));
const coin = ready('g1', '02', graphic('graphic_item', 'Coin'));
const running = { _id: 'g3', status: 'running', types: ['graphic_wall'], animated: true, description: 'a brick wall', free_retries: 2, started_at: '2026-12-23T10:00:00.000Z' };
const snake = ready('s', '21', graphic('graphic_snake_head', 'Dragon'), graphic('graphic_snake_body', 'Dragon body'));

describe('Unused graphics (spec: graphic-generation)', () => {
  let fixture: ComponentFixture<UnusedGraphicsComponent>;
  let element: HTMLElement;
  let http: HttpTestingController;
  let refused: (name: unknown) => boolean;
  let stub: ReturnType<typeof stubGraphics>;
  /** Shows the rows, or hides them. */
  let see: (visible: boolean) => void;

  beforeEach(() => {
    refused = () => false;
    stub = stubGraphics(definition => refused(definition)
      ? [{ codigo: 'no_compila', gravedad: 'error', ruta: 'animation[0]', detalle: 'secret detail' } satisfies ProblemaGrafica] : []);
    const observers = new Set<(entries: { isIntersecting: boolean }[]) => void>();
    let visible = true;
    vi.stubGlobal('IntersectionObserver', class {
      constructor(private readonly seen: (entries: { isIntersecting: boolean }[]) => void) {}
      observe() { observers.add(this.seen); this.seen([{ isIntersecting: visible }]); }
      disconnect() { observers.delete(this.seen); }
    });
    see = value => { visible = value; observers.forEach(seen => seen([{ isIntersecting: value }])); };
    vi.stubGlobal('confirm', vi.fn(() => true));
    TestBed.configureTestingModule({
      imports: [...testImports],
      providers: [...testProviders, { provide: AuthService, useValue: { isAuthenticated$: new BehaviorSubject(true), user$: of(null) } },
        { provide: EngineLoaderService, useValue: stub.loader }]
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => vi.unstubAllGlobals());

  async function settle() {
    for (let i = 0; i < 4; i++) {
      http.match(`${url}/quota`).forEach(request => request.flush({ limit: 10, used: 0, available: true }));
      fixture.detectChanges();
      await new Promise(resolve => setTimeout(resolve));
    }
    fixture.detectChanges();
  }
  async function list(items: object[], totalPages = 1, page = 1) {
    http.expectOne(`${url}?page=${page}`).flush({ items, page, totalPages });
    await settle();
  }
  async function open(...items: object[]) {
    fixture = TestBed.createComponent(UnusedGraphicsComponent);
    element = fixture.nativeElement;
    await settle();
    await list(items);
  }
  const row = (id: string) => element.querySelector<HTMLElement>(`[data-id="${id}"]`)!;
  async function click(id: string, selector: string) {
    row(id).querySelector<HTMLButtonElement>(selector)!.click();
    await settle();
  }
  async function loadLibrary(names: string[] = []) {
    http.expectOne(library).flush(names.map(name => ({ _id: name })));
    await settle();
    http.match(request => request.url === library && request.params.has('ids')).forEach(request => request.flush(names.map(name => ({ _id: name, name }))));
    await settle();
  }

  it('lists the one in progress and the graphics, in the order given (Opening the list, A month later)', async () => {
    await open(running, ghost, coin);
    expect(Array.from(element.querySelectorAll('.unused-graphic'), item => item.getAttribute('data-id'))).toEqual(['g3', 'g2', 'g1']);
    expect(row('g3').textContent).toContain('a brick wall');
    expect(row('g3').querySelector('button')).toBeNull();
    const text = row('g2').textContent!.replace(/\s+/g, ' ');
    for (const part of ['Ghost', 'Enemy graphic', ghost.graphics[0].description, 'Dec 22, 2026']) {
      expect(text).toContain(part);
    }
    expect(stub.previews.filter(preview => !preview.destroyed)).toHaveLength(2);
  });

  it('marks as read what it lists, and nothing without graphics', async () => {
    await open(running, ghost, coin);
    const read = http.expectOne({ method: 'POST', url: `${news}/unused_graphics/read` });
    expect(read.request.body).toEqual({ until: ghost.ready_at });
    read.flush({ unused_graphics: 0, user_templates: 1 });
    await settle();
    expect(TestBed.inject(LibraryNewsService).news()).toEqual({ unused_graphics: 0, user_templates: 1 });
    await open(running);
    http.expectNone({ method: 'POST', url: `${news}/unused_graphics/read` });
  });

  it('draws and checks a graphic only once its row is in view', async () => {
    see(false);
    await open(ghost);
    expect(stub.previews).toHaveLength(0);
    expect(row('g2').querySelector<HTMLButtonElement>('.unused-save')!.disabled).toBe(true);
    see(true);
    await settle();
    expect(stub.previews).toHaveLength(1);
    expect(row('g2').querySelector<HTMLButtonElement>('.unused-save')!.disabled).toBe(false);
  });

  it('saves a graphic with the name written, and it leaves the list (Save)', async () => {
    await open(ghost, coin);
    await click('g2', '.unused-save');
    expect(row('g2').querySelector('input')!.value).toBe('Ghost');
    await click('g2', '.unused-confirm');
    await loadLibrary();
    const save = http.expectOne({ method: 'POST', url: `${url}/g2/save` });
    expect(save.request.body).toEqual({ names: { graphic_enemy: 'Ghost' } });
    save.flush({ templates: [{ _id: 't', ...ghost.graphics[0] }] });
    await settle();
    await list([coin]);
    expect(row('g2')).toBeNull();
    expect(row('g1')).not.toBeNull();
  });

  it('asks for another name and keeps the graphic (Name in use when saving)', async () => {
    await open(ghost);
    await click('g2', '.unused-save');
    await click('g2', '.unused-confirm');
    await loadLibrary(['ghost']);
    expect(row('g2').querySelector('.unused-name-error')!.textContent).toContain('already a template named "Ghost"');
    http.expectNone({ method: 'POST', url: `${url}/g2/save` });
    const input = row('g2').querySelector('input')!;
    input.value = 'Ghost 2';
    input.dispatchEvent(new Event('input'));
    await click('g2', '.unused-confirm');
    // another window took it meanwhile
    http.expectOne({ method: 'POST', url: `${url}/g2/save` }).flush({ message: 'The name "Ghost 2" is already in use' }, { status: 409, statusText: 'Conflict' });
    await settle();
    expect(row('g2').querySelector('.unused-error')!.textContent).toContain('already in use');
  });

  it('saves the head and the body of a snake together (Saving a snake)', async () => {
    await open(snake);
    await click('s', '.unused-save');
    expect(row('s').querySelectorAll('input')).toHaveLength(2);
    await click('s', '.unused-confirm');
    await loadLibrary();
    expect(http.expectOne({ method: 'POST', url: `${url}/s/save` }).request.body)
      .toEqual({ names: { graphic_snake_head: 'Dragon', graphic_snake_body: 'Dragon body' } });
  });

  it('deletes a graphic once confirmed (Discard, Discard not confirmed)', async () => {
    await open(ghost);
    vi.mocked(confirm).mockReturnValueOnce(false);
    await click('g2', '.unused-discard');
    http.expectNone({ method: 'DELETE' });
    await click('g2', '.unused-discard');
    http.expectOne({ method: 'DELETE', url: `${url}/g2` }).flush(null, { status: 204, statusText: 'No content' });
    await settle();
    await list([]);
    expect(element.querySelector('.no-unused-graphics')).not.toBeNull();
  });

  it('offers Retry and Discard for one the engine refuses, without the reason (Graphic that the engine refuses)', async () => {
    refused = () => true;
    await open(ghost);
    expect(row('g2').querySelector('.unused-refused')).not.toBeNull();
    expect(row('g2').textContent).not.toMatch(/secret|no_compila|animation/);
    expect(row('g2').querySelector('.unused-save')).toBeNull();
    expect(row('g2').querySelector('.unused-discard')).not.toBeNull();

    const service = TestBed.inject(GraphicGenerationService);
    await click('g2', '.unused-retry');
    expect(service.target()).toEqual({});
    const retry = http.expectOne({ method: 'POST', url: `${url}/g2/retry` });
    expect((retry.request.body as { problems: unknown }).problems)
      .toEqual([{ graphic: 'graphic_enemy', code: 'no_compila', path: 'animation[0]', detail: 'secret detail' }]);
    retry.flush({ ...ghost, status: 'running', graphics: undefined });
    await settle();
    await list([{ ...ghost, status: 'running', graphics: undefined }]);
    expect(row('g2').querySelector('.unused-running')).not.toBeNull();
    service.forget();
  });

  it('leaves a retry that counts to the author, in the dialog', async () => {
    refused = () => true;
    await open({ ...ghost, free_retries: 0 });
    await click('g2', '.unused-retry');
    http.expectNone({ method: 'POST', url: `${url}/g2/retry` });
    expect(TestBed.inject(GraphicGenerationService).current()).toMatchObject({ _id: 'g2', problems: [{ code: 'no_compila' }] });
  });

  it('shows the next page after the first', async () => {
    fixture = TestBed.createComponent(UnusedGraphicsComponent);
    element = fixture.nativeElement;
    await settle();
    await list([ghost], 2);
    element.querySelector<HTMLButtonElement>('#moreGraphics')!.click();
    await settle();
    await list([ghost], 2);
    await list([coin], 2, 2);
    expect(element.querySelectorAll('.unused-graphic')).toHaveLength(2);
    expect(element.querySelector('#moreGraphics')).toBeNull();
  });

  it('says that the list could not be loaded', async () => {
    fixture = TestBed.createComponent(UnusedGraphicsComponent);
    element = fixture.nativeElement;
    await settle();
    http.expectOne(`${url}?page=1`).error(new ProgressEvent('error'));
    await settle();
    expect(element.querySelector('.alert-danger')).not.toBeNull();
  });
});
