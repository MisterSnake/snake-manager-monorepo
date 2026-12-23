import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { testImports, testProviders } from '../../../testing/test-setup';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { FruitData } from '../../models/FruitData';
import { TemplateLibrary } from '../../models/templateLibrary';
import { AdventureContext } from '../../variables/adventure-context';
import { TemplateOption } from '../../variables/template-registry';
import { FruitListDetailComponent } from '../fruit-list-detail/fruit-list-detail.component';
import { SectionContext } from '../section-parameters/section-context';
import { TemplateLibraryComponent } from './template-library.component';

const templatesUrl = `${environment.baseUrl}/user-templates`;
let el: HTMLElement;
function byId<T extends HTMLElement>(id: string): T {
  const found = el.querySelector<T>('#' + id);
  if (found === null) {
    throw new Error(`#${id} not found`);
  }
  return found;
}
function click(fixture: ComponentFixture<unknown>, id: string): void {
  byId(id).click();
  fixture.detectChanges();
}

const item = (name: string, value: object = {}) => ({ template_name: name, _editor: { kind: 'fruit_item' }, template_value: value });
const silver: TemplateOption = { name: 'silver', kind: 'fruit_item', parameters: [], perDevice: false };

function setup(options: TemplateOption[] = []) {
  TestBed.configureTestingModule({
    imports: [...testImports],
    providers: [...testProviders, AdventureContext, SectionContext,
      { provide: EngineLoaderService, useValue: { loadGraphicsTools: () => Promise.resolve(null), loadConfigurationTools: () => Promise.resolve(null) } }]
  });
  const context = TestBed.inject(SectionContext);
  context.templateOptions.set(options);
  return context;
}

function createLibrary(value: unknown[]) {
  const library = TemplateLibrary.from(value);
  const fixture = TestBed.createComponent(TemplateLibraryComponent);
  el = fixture.nativeElement;
  fixture.componentRef.setInput('library', library);
  fixture.componentRef.setInput('key', 't');
  fixture.detectChanges();
  return { fixture, library };
}

/** The labels a template picker (an item's base) offers, by group: "" for those outside any group. */
function offered(picker: HTMLSelectElement): string[] {
  return Array.from(picker.options).filter(o => o.value !== '')
    .map(o => `${o.parentElement instanceof HTMLOptGroupElement ? o.parentElement.label + ': ' : ''}${o.textContent!.trim()}`);
}

describe('Inner templates in the editor (spec: inner-templates)', () => {
  it('shows a new inner template open, with its name, type and body editable (Adding an inner template)', () => {
    setup();
    const { fixture, library } = createLibrary([item('golden')]);
    click(fixture, 't_0_toggle');
    // a template without inner templates: the list is collapsed, saying it holds none
    expect(byId('t_0_innerList').hidden).toBe(true);
    expect(el.querySelector('.inner-templates .inner-count')?.textContent).toContain('none');
    click(fixture, 't_0_innerToggle');

    byId<HTMLInputElement>('t_0_inner_newName').value = 'bonus';
    byId<HTMLSelectElement>('t_0_inner_newKind').value = 'condition';
    click(fixture, 't_0_inner_add');

    expect(byId<HTMLInputElement>('t_0_inner_0_name').readOnly).toBe(false);
    expect(byId('t_0_inner_0_toggle').getAttribute('aria-expanded')).toBe('true');
    // an inner template holds no inner templates
    expect(el.querySelector('#t_0_inner_0_innerToggle')).toBeNull();
    expect(library.getSnakeParams()).toEqual([{
      ...item('golden'), inner_templates: [{ template_name: 'bonus', _editor: { kind: 'condition' }, template_value: true }]
    }]);
    // the library's row shows how many it holds
    expect(el.querySelector('.template-definition .inner-count')?.textContent).toContain('1 inner template');
  });

  it('offers only the types of inner template its body can use', () => {
    setup();
    createLibrary([item('golden'), { template_name: 'safe', _editor: { kind: 'fail_strategy_list' }, template_value: [] },
      { template_name: 'zone', _editor: { kind: 'map_section' }, template_value: {} }]);
    const offeredKinds = (i: number) => Array.from(byId<HTMLSelectElement>(`t_${i}_inner_newKind`).options, o => o.value);
    expect(offeredKinds(0)).toEqual(['action', 'axis_position', 'condition', 'fail_strategy']);
    expect(offeredKinds(1)).toEqual(['fail_strategy']);
    expect(offeredKinds(2)).toEqual(['action', 'action_list', 'fail_strategy', 'fail_strategy_list']);
  });

  it('hides the inner list of a template whose body cannot use one, unless it already holds some', () => {
    setup();
    createLibrary([
      { template_name: 'speed', _editor: { kind: 'number' }, template_value: 3 },
      { template_name: 'bump', _editor: { kind: 'action' }, template_value: { add_score: 1 } },
      { template_name: 'old', _editor: { kind: 'quantity' }, template_value: 1, inner_templates: [item('kept')] }
    ]);
    expect(el.querySelector('#t_0_innerToggle')).toBeNull();
    expect(el.querySelector('#t_1_innerToggle')).toBeNull();
    // what it holds stays shown and editable, but no other can be added
    expect(el.querySelector('#t_2_innerToggle')).not.toBeNull();
    expect(el.querySelector('#t_2_inner_0_name')).not.toBeNull();
    expect(el.querySelector('#t_2_inner_newName')).toBeNull();
  });

  it('shows loaded inner templates collapsed, their list open (Loaded inner templates, Collapsed by default)', () => {
    setup();
    const { fixture } = createLibrary([{ ...item('golden'), inner_templates: [item('bonus'), item('points')] }]);
    expect(byId<HTMLInputElement>('t_0_name').readOnly).toBe(true);
    click(fixture, 't_0_toggle');
    expect(byId('t_0_innerList').hidden).toBe(false);
    for (const i of [0, 1]) {
      expect(byId<HTMLInputElement>(`t_0_inner_${i}_name`).readOnly).toBe(true);
      expect(byId(`t_0_inner_${i}_toggle`).getAttribute('aria-expanded')).toBe('false');
    }
  });

  it('shows the inner list of a map section template below its section editor (Map section template)', () => {
    setup();
    createLibrary([{ template_name: 'zone', _editor: { kind: 'map_section' }, template_value: {}, inner_templates: [item('bonus')] }]);
    const sectionEditor = el.querySelector('app-section-parameters');
    const list = byId('t_0_innerToggle');
    expect(sectionEditor).not.toBeNull();
    expect(sectionEditor!.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("offers the container's other inner templates, never itself nor the container (Picker inside an inner template)", () => {
    setup([{ ...silver, kind: 'condition' }, { name: 'golden', kind: 'condition', parameters: [], perDevice: false }]);
    const condition = (name: string) => ({ template_name: name, _editor: { kind: 'condition' }, template_value: { template: 'silver' } });
    const { fixture } = createLibrary([
      { ...condition('golden'), inner_templates: [condition('bonus'), condition('points'), item('fruit')] }
    ]);
    click(fixture, 't_0_toggle');
    // the container's body, then its inner templates' bodies (the pickers of a condition based on a template)
    const pickers = Array.from(el.querySelectorAll<HTMLSelectElement>('select[id$="_use_template"]'));
    expect(pickers).toHaveLength(3);
    const [body, bonus] = pickers;
    expect(offered(body)).toEqual(['Adventure templates: silver', 'Inner templates: bonus', 'Inner templates: points']);
    expect(offered(bonus)).toEqual(['Adventure templates: silver', 'Inner templates: points']);
  });

  it('writes an inner template use when a row, a condition or a position is added from one', () => {
    setup();
    const strategy = { template_name: 'Failure strategy 1', _editor: { kind: 'fail_strategy' }, template_value: { type: 'search' } };
    const action = { template_name: 'bump', _editor: { kind: 'action' }, template_value: { add_score: 1 } };
    const when = { template_name: 'when', _editor: { kind: 'condition' }, template_value: true };
    const column = { template_name: 'column', _editor: { kind: 'axis_position' }, template_value: 2 };
    const { fixture, library } = createLibrary([
      { ...item('golden'), inner_templates: [strategy, action, when, column] },
      { template_name: 'check', _editor: { kind: 'condition' }, template_value: true, inner_templates: [when] }
    ]);
    click(fixture, 't_0_toggle');
    click(fixture, 't_0_fail_addTemplate');
    click(fixture, 't_0_item_eatActions_addTemplate');
    const mode = byId<HTMLSelectElement>('t_0_x_mode');
    mode.value = 'template';
    mode.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    click(fixture, 't_1_toggle');
    const kind = byId<HTMLSelectElement>('t_1_condition_type');
    kind.value = 'template';
    kind.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const [golden, check] = library.getSnakeParams() as { template_value: Record<string, unknown> }[];
    expect(golden.template_value['fail']).toEqual([{ inner_template: 'Failure strategy 1' }]);
    expect(golden.template_value['on_eat']).toEqual({ set_conditions: [{ inner_template: 'bump' }] });
    expect(golden.template_value['x']).toEqual({ inner_template: 'column' });
    expect(check.template_value).toEqual({ inner_template: 'when' });
    expect(el.textContent).not.toContain('not found here');
  });

  it('offers no inner template outside the container (Picker outside the container)', () => {
    setup([silver]);
    const fixture = TestBed.createComponent(FruitListDetailComponent);
    el = fixture.nativeElement;
    const fruit = new FruitData();
    fixture.componentRef.setInput('fruit', fruit);
    fixture.detectChanges();
    expect(offered(el.querySelector<HTMLSelectElement>(`#item_${fruit.id}_baseNew`)!)).toEqual(['Adventure templates: silver']);
  });

  it('renames the uses within the container after confirming them (Renaming)', () => {
    setup();
    const { fixture, library } = createLibrary([{
      ...item('golden', { on_eat: { inner_template: 'points' } }),
      inner_templates: [{ template_name: 'bonus', _editor: { kind: 'action_list' }, template_value: [{ inner_template: 'points' }] },
        { template_name: 'points', _editor: { kind: 'action_list' }, template_value: [] }]
    }]);
    click(fixture, 't_0_toggle');
    click(fixture, 't_0_inner_1_toggle');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const name = byId<HTMLInputElement>('t_0_inner_1_name');
    name.value = 'score';
    name.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(confirm.mock.calls[0][0]).toContain('the template "golden"');
    expect(confirm.mock.calls[0][0]).toContain('the inner template "bonus"');
    confirm.mockRestore();
    const saved = JSON.stringify(library.getSnakeParams());
    expect(saved).not.toContain('"points"');
    expect(saved.match(/"inner_template":"score"/g)).toHaveLength(2);
  });

  it('lists the uses within the container before removing (Renaming and removing an inner template)', () => {
    setup();
    const { fixture, library } = createLibrary([{
      ...item('golden', { on_eat: { inner_template: 'points' } }),
      inner_templates: [{ template_name: 'points', _editor: { kind: 'action_list' }, template_value: [] }]
    }]);
    click(fixture, 't_0_toggle');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    click(fixture, 't_0_inner_0_remove');
    expect(confirm.mock.calls[0][0]).toContain('the template "golden"');
    confirm.mockRestore();
    expect(JSON.stringify(library.getSnakeParams())).toContain('"template_name":"points"');
  });
});

describe('Promoting an inner template (spec: inner-templates)', () => {
  const action = (name: string, value: unknown[] = []) => ({ template_name: name, _editor: { kind: 'action_list' }, template_value: value });
  const golden = () => ({
    ...item('golden', { on_eat: { inner_template: 'bonus' } }),
    inner_templates: [action('bonus', [{ inner_template: 'points' }]), action('points'), action('unused')]
  });

  function promote(fixture: ComponentFixture<unknown>, index: number, target: string, name?: string) {
    click(fixture, `t_0_inner_${index}_promote_${target}`);
    if (name !== undefined) {
      byId<HTMLInputElement>(`t_0_inner_${index}_promoteName`).value = name;
    }
    click(fixture, `t_0_inner_${index}_promoteConfirm`);
  }

  it('copies it, with the siblings it uses, into a map template of the section (Promoting to a map template)', async () => {
    setup();
    const { fixture, library } = createLibrary([golden()]);
    const before = structuredClone(library.getSnakeParams());
    click(fixture, 't_0_toggle');
    // inside an adventure: a map template, never a user template
    expect(el.querySelector('#t_0_inner_0_promote_user')).toBeNull();
    promote(fixture, 0, 'map');
    await fixture.whenStable();
    fixture.detectChanges();

    expect(library.getSnakeParams()).toEqual([
      (before as unknown[])[0],
      { ...action('bonus', [{ inner_template: 'points' }]), inner_templates: [action('points')] }
    ]);
    // the new template is shown open
    expect(byId('t_1_toggle').getAttribute('aria-expanded')).toBe('true');
  });

  it('refuses a name the section already uses, changing nothing until another is accepted (Clashing name)', async () => {
    setup();
    const { fixture, library } = createLibrary([golden(), item('bonus')]);
    click(fixture, 't_0_toggle');
    promote(fixture, 0, 'map');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('.promotion-error')?.textContent).toContain('already has a template named "bonus"');
    expect(library.definitions.length).toBe(2);

    promote(fixture, 0, 'map', 'bonus copy');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(library.definitions.map(d => d.name)).toEqual(['golden', 'bonus', 'bonus copy']);
  });

  it('offers a user template only for the types a user template can have (Type that cannot be a user template)', async () => {
    TestBed.configureTestingModule({
      imports: [...testImports],
      providers: [...testProviders, SectionContext, { provide: EngineLoaderService, useValue: { loadGraphicsTools: () => Promise.resolve(null), loadConfigurationTools: () => Promise.resolve(null) } }]
    });
    const { fixture } = createLibrary([{
      ...item('golden'),
      inner_templates: [item('bonus', { fail: { inner_template: 'safe' } }), { template_name: 'when', _editor: { kind: 'condition' }, template_value: true },
        { template_name: 'safe', _editor: { kind: 'fail_strategy_list' }, template_value: [] }]
    }]);
    click(fixture, 't_0_toggle');
    expect(el.querySelector('#t_0_inner_0_promote_map')).toBeNull();
    expect(el.querySelector('#t_0_inner_1_promote_user')).toBeNull();
    expect(el.querySelector('#t_0_inner_2_promote_user')).not.toBeNull();

    const http = TestBed.inject(HttpTestingController);
    promote(fixture, 0, 'user', 'Golden bonus');
    http.expectOne({ method: 'GET', url: templatesUrl }).flush([]);
    await new Promise(resolve => setTimeout(resolve));
    const request = http.expectOne({ method: 'POST', url: templatesUrl });
    expect(request.request.body).toEqual({
      name: 'Golden bonus', description: '', template_type: 'fruit_item', template: { fail: { inner_template: 'safe' } },
      inner_templates: [{ template_name: 'safe', _editor: { kind: 'fail_strategy_list' }, template_value: [] }]
    });
  });
});