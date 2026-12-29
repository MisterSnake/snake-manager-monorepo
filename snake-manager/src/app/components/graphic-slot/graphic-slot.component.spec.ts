import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { noGraphics, sampleGraphic, stubGraphics } from '../../../testing/graphics';
import { testImports, testProviders } from '../../../testing/test-setup';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { GraphicSlot, InheritedGraphic } from '../../models/sectionGraphics';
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
  const library = () => userTemplateOptions([user('a', 'Coin'), user('b', 'Gem'), user('w', 'Ice', sampleGraphic('graphic_wall'))], new Set());

  afterEach(() => vi.unstubAllGlobals());

  it('offers only the graphics of its type, each one drawn, and uses the chosen one (Matching type)', async () => {
    setUp(library());
    await render(undefined);
    expect(element.querySelector('.graphic-slot-empty')!.textContent).toBe('Game default');
    expect(element.querySelector<HTMLElement>('.default-graphic')!.hidden).toBe(false);
    expect(stub.defaults).toMatchObject([{ place: 'item.entity', destroyed: false, options: { celdas: 1, pxCelda: 40 } }]);
    await click('#k_choose');
    expect(Array.from(element.querySelectorAll('.graphic-option'), option => option.textContent!.trim())).toEqual(['Coin', 'Gem']);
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

  it('leaves the graphic as it was when choosing is cancelled, above or below the list (Cancel choosing)', async () => {
    setUp(library());
    await render({ user_template: 'a' });
    const button = () => element.querySelector('#k_choose')!.textContent;
    for (const cancel of ['#k_choose', '#k_cancelChoosing']) {
      expect(button()).toBe('Change');
      await click('#k_choose');
      expect(button()).toBe('Cancel');
      await click(cancel);
      expect(element.querySelector('.graphic-option, #k_cancelChoosing')).toBeNull();
    }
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
    expect(element.querySelector('#k_adjust')!.textContent).toBe('Adjust');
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

  it('names a template that is not found, and saves it unchanged', async () => {
    setUp([]);
    await render({ template: 'Gone' });
    expect(element.querySelector('.graphic-slot-name')!.textContent).toBe('Gone (not found here)');
    expect(element.querySelector('.graphic-unknown')).not.toBeNull();
    expect(slot.getSnakeParams()).toEqual({ template: 'Gone' });
  });
});
