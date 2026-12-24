import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BehaviorSubject, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { stubGraphics } from '../../../testing/graphics';
import { testImports, testProviders } from '../../../testing/test-setup';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import type { ProblemaGrafica } from '../../engine/snake-engine';
import { GeneratedGraphic, GeneratorTarget, GenerationQuota } from '../../models/graphicGeneration';
import { GraphicKind } from '../../models/templateLibrary';
import { TemplateUse } from '../../models/templateUse';
import { AuthService } from '../../services/auth.service';
import { GraphicGenerationService } from '../../services/graphic-generation.service';
import { GraphicGeneratorComponent } from './graphic-generator.component';

const url = `${environment.baseUrl}/graphic-generations`;
const library = `${environment.baseUrl}/user-templates`;
const red = { red: 200, green: 0, blue: 0 };
/** A graphic with one colour and one number of its own. */
const graphic = (type: GraphicKind, name: string, more: Record<string, unknown> = {}): GeneratedGraphic => ({
  template_type: type, name, description: `About ${name}`, inner_templates: [],
  template: { ...more, animation: [{ sphere: { color: { template_parameter: 'main', default_value: red }, size: { template_parameter: `size_${type}`, default_value: 50 } } }] },
  parameter_info: [{ name: 'main', label: 'Main colour', type: 'color' }, { name: `size_${type}`, label: 'Size', type: 'number', min: 10, max: 100 }]
});
const coin = graphic('graphic_item', 'Coin');
const head = graphic('graphic_snake_head', 'Dragon head');
const body = graphic('graphic_snake_body', 'Dragon body');

describe('GraphicGeneratorComponent (spec: graphic-generation)', () => {
  let fixture: ComponentFixture<GraphicGeneratorComponent>;
  let element: HTMLElement;
  let http: HttpTestingController;
  let service: GraphicGenerationService;
  let stub: ReturnType<typeof stubGraphics>;
  let problems: ProblemaGrafica[];
  let quota: GenerationQuota;

  beforeEach(() => {
    problems = [];
    quota = { limit: 10, used: 3, available: true };
    vi.stubGlobal('confirm', vi.fn(() => true));
    stub = stubGraphics(() => problems);
    TestBed.configureTestingModule({
      imports: [...testImports],
      providers: [...testProviders, { provide: AuthService, useValue: { isAuthenticated$: new BehaviorSubject(true), user$: of(null) } },
        { provide: EngineLoaderService, useValue: stub.loader }]
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(GraphicGenerationService);
  });

  afterEach(() => vi.unstubAllGlobals());

  async function settle() {
    for (let i = 0; i < 4; i++) {
      http.match(`${url}/quota`).forEach(request => request.flush({ ...quota }));
      fixture.detectChanges();
      await new Promise(resolve => setTimeout(resolve));
    }
    fixture.detectChanges();
  }
  async function open(target: GeneratorTarget = {}) {
    service.open(target);
    fixture = TestBed.createComponent(GraphicGeneratorComponent);
    element = fixture.nativeElement;
    await settle();
  }
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => element.querySelector<T>(selector);
  async function click(selector: string) {
    get<HTMLButtonElement>(selector)!.click();
    await settle();
  }
  async function write(selector: string, text: string) {
    const input = get<HTMLInputElement>(selector)!;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    await settle();
  }
  async function choose(value: string) {
    const select = get<HTMLSelectElement>('#generatorType')!;
    select.value = value;
    select.dispatchEvent(new Event('change'));
    await settle();
  }
  const generation = (status: string, more = {}) =>
    ({ _id: 'g1', status, types: ['graphic_item'], animated: true, description: 'a coin', free_retries: 2, ...more });
  /** Answers the request sent; one that has already ended needs no polling. */
  async function answer(path: string, value: object) {
    const post = http.expectOne({ method: 'POST', url: url + path });
    post.flush(value);
    await settle();
    return post.request.body as Record<string, unknown>;
  }
  async function result(graphics: GeneratedGraphic[], more = {}, target: GeneratorTarget = {}) {
    await open(target);
    await write('#generatorText', 'a coin');
    await click('#generatorGenerate');
    return answer('', generation('ready', { types: graphics.map(({ template_type }) => template_type), graphics, ...more }));
  }
  const loadLibrary = async (names: string[] = []) => {
    http.expectOne(library).flush(names.map(name => ({ _id: name })));
    await settle();
    if (names.length > 0) {
      http.expectOne(request => request.url === library && request.params.has('ids')).flush(names.map(name => ({ _id: name, name })));
    }
    await settle();
  };
  const drawn = () => stub.previews.filter(preview => !preview.destroyed).map(({ definition }) => JSON.stringify(definition));

  describe('request', () => {
    it('says where the text goes, next to it, and how many are left (Before generating)', async () => {
      await open();
      expect(get('#generatorPrivacy')!.textContent).toContain('sent to Anthropic');
      expect(get('#generatorText')!.getAttribute('aria-describedby')).toBe('generatorPrivacy');
      expect(get('.generator-quota')!.textContent).toContain('7 of 10');
      expect(get<HTMLButtonElement>('#generatorGenerate')!.disabled).toBe(true);
    });

    it('starts a generation and shows it in progress (Animated enemy)', async () => {
      await open();
      await choose('graphic_enemy');
      await write('#generatorText', 'a ghost that floats');
      await click('#generatorGenerate');
      expect(await answer('', generation('running'))).toMatchObject({ types: ['graphic_enemy'], animated: true, description: 'a ghost that floats' });
      expect(get('.generator-running')).not.toBeNull();
      service.forget();
    });

    it('does not ask how an effect moves (Effect)', async () => {
      await open();
      expect(get('.generator-animation')).not.toBeNull();
      await choose('graphic_effect');
      expect(get('.generator-animation')).toBeNull();
    });

    it('says when there will be more with none left (Limit reached)', async () => {
      quota.used = 10;
      await open();
      await write('#generatorText', 'a coin');
      expect(get('.generator-quota')!.textContent).toMatch(/no generations left today\. You can generate again on \w+ \d+, \d\d:\d\d/);
      expect(fixture.componentInstance.nextDay().getTime()).toBeGreaterThan(Date.now());
      expect(fixture.componentInstance.nextDay().getTime() % 86_400_000).toBe(0);
      expect(get<HTMLButtonElement>('#generatorGenerate')!.disabled).toBe(true);
    });

    it('says that it is not available (Switched off)', async () => {
      quota.available = false;
      await open();
      await write('#generatorText', 'a coin');
      expect(get('.generator-quota')!.textContent).toContain('not available for now');
      expect(get<HTMLButtonElement>('#generatorGenerate')!.disabled).toBe(true);
    });

    it('has the type of the place set, and offers head and body only for the snake', async () => {
      await open({ kind: 'graphic_wall' });
      expect(Array.from(get('#generatorType')!.children, option => option.textContent)).toEqual(['Wall graphic']);
      service.open({ kind: 'graphic_snake_head', pair: true });
      await settle();
      expect(Array.from(get('#generatorType')!.children, option => option.textContent)).toEqual(['Snake head graphic', 'Snake head and body']);
    });

    it("shows the model's words when it declines, and keeps the text (Unrelated text)", async () => {
      await open();
      await write('#generatorText', 'a poem');
      await click('#generatorGenerate');
      await answer('', generation('declined', { message: 'I can only draw graphics.' }));
      expect(get('.generator-declined')!.textContent).toBe('I can only draw graphics.');
      expect(get('#generatorRetry')).toBeNull();
      await click('#generatorLeave');
      expect(get<HTMLTextAreaElement>('#generatorText')!.value).toBe('a poem');
    });

    it('keeps its keys from the dialogs below, and Escape closes it', async () => {
      await open();
      const below = vi.fn();
      window.addEventListener('keydown', below);
      document.body.append(element);
      get('.graphic-generator')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      window.removeEventListener('keydown', below);
      expect(below).not.toHaveBeenCalled();
      expect(service.target()).toBeNull();
    });
  });

  describe('result', () => {
    it('shows the description and the preview, which follows the parameters, and saves nothing (Trying a parameter)', async () => {
      await result([coin]);
      expect(get('.generated-description')!.textContent).toBe('About Coin');
      expect(element.innerHTML).not.toMatch(/animation"|template_parameter|sphere/);
      await write('[data-name="main"] input', '#0000ff');
      expect(drawn()[0]).toContain('"blue":255');
      http.expectNone({ method: 'POST' });
    });

    it('deletes the graphic when discarded and goes back to the text (Discarding the result)', async () => {
      await result([coin]);
      vi.mocked(confirm).mockReturnValueOnce(false);
      await click('#generatorDiscard');
      http.expectNone({ method: 'DELETE' });
      expect(get('#generatorAccept')).not.toBeNull();

      await click('#generatorDiscard');
      expect(vi.mocked(confirm).mock.lastCall![0]).toBe('Discard "Coin"? It is deleted for good.');
      http.expectOne({ method: 'DELETE', url: `${url}/g1` }).flush(null, { status: 204, statusText: 'No content' });
      await settle();
      expect(get<HTMLTextAreaElement>('#generatorText')!.value).toBe('a coin');
      http.expectNone(library);
    });

    it('leaves the graphic in Unused graphics and asks for another (Keeping the result for later)', async () => {
      await result([coin]);
      await click('#generatorKeep');
      http.expectNone({ method: 'DELETE' });
      http.expectNone({ method: 'POST' });
      expect(confirm).not.toHaveBeenCalled();
      expect(service.current()).toBeNull();
      expect(service.target()).not.toBeNull();
      expect(get<HTMLTextAreaElement>('#generatorText')!.value).toBe('');
      expect(get<HTMLSelectElement>('#generatorType')!.value).toBe('graphic_item');
    });

    it('keeps the result when it could not be discarded', async () => {
      await result([coin]);
      await click('#generatorDiscard');
      http.expectOne({ method: 'DELETE', url: `${url}/g1` }).error(new ProgressEvent('error'));
      await settle();
      expect(get('.generator-accept-error')!.textContent).toContain('could not be discarded');
      expect(service.current()!.status).toBe('ready');
    });

    it('creates a user template with the name written (From My Templates)', async () => {
      const accepted = vi.fn();
      await result([coin], {}, { accepted });
      await write('#generatedName_0', 'Gold');
      await click('#generatorAccept');
      await loadLibrary();
      const post = http.expectOne({ method: 'POST', url: `${url}/g1/save` });
      expect(post.request.body).toEqual({ names: { graphic_item: 'Gold' } });
      post.flush({ templates: [{ _id: 'new', ...coin, name: 'Gold' }] });
      await settle();
      expect(accepted).toHaveBeenCalledOnce();
      expect([service.target(), service.current(), service.request().text]).toEqual([null, null, '']);
    });

    it('asks for another name and keeps the result (Name in use)', async () => {
      await result([coin]);
      await click('#generatorAccept');
      await loadLibrary(['coin']);
      expect(get('.generated-name-error')!.textContent).toContain('already a template named "Coin"');
      http.expectNone({ method: 'POST', url: `${url}/g1/save` });
      await write('#generatedName_0', 'Coin 2');
      await click('#generatorAccept');
      // another window took it meanwhile
      http.expectOne({ method: 'POST', url: `${url}/g1/save` }).flush({ message: 'You already have a template with that name' }, { status: 409, statusText: 'Conflict' });
      await settle();
      expect(get('.generator-accept-error')!.textContent).toContain('already have');
      expect(service.current()!.status).toBe('ready');
    });

    it('is a failure, without its detail, when the engine finds an error, which a retry reports (Graphic that cannot be drawn, Retry)', async () => {
      problems = [{ codigo: 'no_compila', gravedad: 'error', ruta: 'animation[0]', detalle: 'secret detail' }];
      await result([coin]);
      expect(get('.generator-failed')).not.toBeNull();
      expect(element.textContent).not.toMatch(/secret|animation\[0\]|no_compila/);
      expect(get('.generator-retry-cost')!.textContent).toContain('does not count');
      problems = [];
      await click('#generatorRetry');
      const sent = await answer('/g1/retry', generation('ready', { graphics: [coin], free_retries: 1 }));
      expect(sent['problems']).toEqual([{ graphic: 'graphic_item', code: 'no_compila', path: 'animation[0]', detail: 'secret detail' }]);
      expect(get('#generatorAccept')).not.toBeNull();
    });

    it('is not a failure when the engine only warns', async () => {
      problems = [{ codigo: 'sobresale', gravedad: 'aviso', ruta: '', detalle: 'big' }];
      await result([coin]);
      expect(get('#generatorAccept')).not.toBeNull();
    });

    it('is a failure when a static graphic moves (Static graphic that moves)', async () => {
      const moving = graphic('graphic_item', 'Coin', { duration: 2 });
      await result([moving], { animated: false });
      expect(get('.generator-failed')).not.toBeNull();
      await click('#generatorRetry');
      const sent = await answer('/g1/retry', generation('ready', { graphics: [coin], animated: false }));
      expect(sent['problems']).toMatchObject([{ code: 'not_static' }]);
      expect(get('#generatorAccept')).not.toBeNull();
    });

    it('says when a retry counts, and offers none without generations left (Third retry)', async () => {
      await open();
      await write('#generatorText', 'a coin');
      await click('#generatorGenerate');
      quota.used = 10;
      await answer('', generation('failed', { free_retries: 0 }));
      expect(get('.generator-retry-cost')!.textContent).toContain('counts as one');
      expect(get<HTMLButtonElement>('#generatorRetry')!.disabled).toBe(true);
    });

    it('says that one that was not served did not count, and can be tried again (Service not available)', async () => {
      await open();
      await write('#generatorText', 'a coin');
      await click('#generatorGenerate');
      await answer('', generation('unavailable', { free_retries: 0 }));
      expect(get('.generator-unserved')!.textContent).toContain('not counted');
      expect(get<HTMLButtonElement>('#generatorRetry')!.disabled).toBe(false);
    });
  });

  describe('change', () => {
    async function darker() {
      await result([coin]);
      await write('#generatorChange', 'make it darker');
      await click('#generatorAskChange');
      return answer('/g1/modify', generation('ready', { _id: 'g2', change: 'make it darker', graphics: [{ ...coin, name: 'Dark coin' }] }));
    }

    it('shows a new version of the graphic (Darker)', async () => {
      expect(await darker()).toMatchObject({ instruction: 'make it darker' });
      expect(get<HTMLInputElement>('#generatedName_0')!.value).toBe('Dark coin');
    });

    it('can return to the one before and accept it (Going back)', async () => {
      await darker();
      await click('#generatorBack');
      expect(get<HTMLInputElement>('#generatedName_0')!.value).toBe('Coin');
      expect(get('#generatorBack')).toBeNull();
      await click('#generatorAccept');
      await loadLibrary();
      // the first one: the change stays in Unused graphics
      expect(http.expectOne({ method: 'POST', url: `${url}/g1/save` }).request.body).toEqual({ names: { graphic_item: 'Coin' } });
    });

    it('goes back to the result when the change fails', async () => {
      await result([coin]);
      await write('#generatorChange', 'make it darker');
      await click('#generatorAskChange');
      await answer('/g1/modify', generation('failed', { _id: 'g2' }));
      await click('#generatorLeave');
      expect(get<HTMLInputElement>('#generatedName_0')!.value).toBe('Coin');
    });
  });

  describe('head and body', () => {
    it('are asked for once and created together (Matching snake)', async () => {
      await open();
      await choose('snake');
      await write('#generatorText', 'a green dragon');
      await click('#generatorGenerate');
      const sent = await answer('', generation('ready', { types: ['graphic_snake_head', 'graphic_snake_body'], graphics: [head, body] }));
      expect(sent['types']).toEqual(['graphic_snake_head', 'graphic_snake_body']);
      await click('#generatorAccept');
      await loadLibrary();
      const post = http.expectOne({ method: 'POST', url: `${url}/g1/save` });
      expect(post.request.body).toEqual({ names: { graphic_snake_head: 'Dragon head', graphic_snake_body: 'Dragon body' } });
      post.flush({ templates: [{ _id: 'a', ...head }, { _id: 'b', ...body }] });
      await settle();
      expect(service.target()).toBeNull();
    });

    it('need different names', async () => {
      await result([head, { ...body, name: 'Dragon head' }]);
      await click('#generatorAccept');
      await loadLibrary();
      expect(get('.generated-name-error')!.textContent).toContain('its own name');
    });

    it('share the control of a parameter of the same name (Shared colour)', async () => {
      await result([head, body]);
      expect(element.querySelectorAll('[data-name="main"]')).toHaveLength(1);
      expect(element.querySelectorAll('.graphic-parameter')).toHaveLength(3);
      await write('[data-name="main"] input', '#0000ff');
      expect(drawn()).toHaveLength(2);
      drawn().forEach(definition => expect(definition).toContain('"blue":255'));
    });

    it('fill both places, each with the values tried of its own parameters', async () => {
      const use = vi.fn<(uses: ReadonlyMap<GraphicKind, TemplateUse>) => void>();
      const section = { taken: () => false, addGraphics: vi.fn() };
      await result([head, body], {}, { kind: 'graphic_snake_head', pair: true, library: section, use });
      await write('[data-name="size_graphic_snake_head"] input', '80');
      await click('#generatorAccept');
      expect(section.addGraphics).toHaveBeenCalledWith([head, body], 'g1');
      http.expectNone({ method: 'POST', url: `${url}/g1/save` });
      const uses = Array.from(use.mock.calls[0][0], ([kind, value]) => [kind, value.getSnakeParams()]);
      expect(uses).toEqual([
        ['graphic_snake_head', { template: { template_name: 'Dragon head', size_graphic_snake_head: 80 } }],
        ['graphic_snake_body', { template: 'Dragon body' }]
      ]);
    });
  });

  it('keeps a result that does not fit the place, without using it there', async () => {
    const use = vi.fn();
    const section = { taken: () => false, addGraphics: vi.fn() };
    await result([coin]);
    service.open({ kind: 'graphic_wall', library: section, use });
    await settle();
    expect(get('.generator-foreign')).not.toBeNull();
    await click('#generatorAccept');
    expect(section.addGraphics).toHaveBeenCalledWith([coin], 'g1');
    expect(use).not.toHaveBeenCalled();
  });

  it('uses a user template in the place, with the values tried', async () => {
    const use = vi.fn<(uses: ReadonlyMap<GraphicKind, TemplateUse>) => void>();
    await result([coin], {}, { kind: 'graphic_item', library: { taken: () => false, addGraphics: vi.fn() }, use });
    await write('[data-name="size_graphic_item"] input', '80');
    await click('#generatedToUser');
    await click('#generatorAccept');
    await loadLibrary();
    http.expectOne({ method: 'POST', url: `${url}/g1/save` }).flush({ templates: [{ _id: 'new', ...coin }] });
    await settle();
    expect(use.mock.calls[0][0].get('graphic_item')!.getSnakeParams()).toEqual({ user_template: { template_name: 'new', size_graphic_item: 80 } });
  });

  it('asks for a variant with the graphic and the change, moving as it does', async () => {
    await open({ base: coin });
    await settle();
    expect(get<HTMLInputElement>('#generatorStatic')!.checked).toBe(true);
    await write('#generatorText', 'with horns');
    await click('#generatorGenerate');
    expect(await answer('', generation('ready', { graphics: [coin] }))).toMatchObject({ base: coin, description: 'with horns', animated: false, types: ['graphic_item'] });
  });
});
