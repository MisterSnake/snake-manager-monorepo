import { ComponentFixture, TestBed } from '@angular/core/testing';
import { testImports, testProviders } from '../../../testing/test-setup';
import { ConfigurationTools, EngineLoaderService } from '../../engine/engine-loader.service';
import { SchemaValidator } from '../../engine/schema-validator';
import schema from '../../engine/snake-engine.schema.json';
import { ConfiguracionResuelta, OpcionesResolucion } from '../../engine/snake-engine';
import { Condition } from '../../models/condition';
import { FruitData } from '../../models/FruitData';
import { MapParameters } from '../../models/mapParameters';
import { TEMPLATE_KINDS, TemplateLibrary } from '../../models/templateLibrary';
import { WallParameters } from '../../models/wallsParameters';
import { AdventureContext } from '../../variables/adventure-context';
import { TemplateOption, applyTemplateRenames, collectTemplateEntries, findTemplateUses, visibleTemplates } from '../../variables/template-registry';
import { ConditionEditorComponent } from '../condition-editor/condition-editor.component';
import { FruitListDetailComponent } from '../fruit-list-detail/fruit-list-detail.component';
import { FruitListElementComponent } from '../fruit-list-element/fruit-list-element.component';
import { SectionContext } from '../section-parameters/section-context';
import { TemplatePreviewComponent } from '../template-preview/template-preview.component';
import { TemplateLibraryComponent } from './template-library.component';

/** A stand-in for the engine's resolver: returns what the test says each device resolves the preview to. */
function fakeTools(previews: Partial<Record<'desktop' | 'mobile', unknown>>, seen: unknown[] = []): ConfigurationTools {
  return {
    validator: new SchemaValidator(schema),
    resolve: (configuration: unknown, options: OpcionesResolucion = {}): ConfiguracionResuelta => {
      seen.push(configuration);
      const device = options.dispositivo ?? 'desktop';
      return { general_configurations: {}, custom_map: { general: { _editor_preview: previews[device] } } };
    }
  };
}

function option(name: string, kind: string, extra: Partial<TemplateOption> = {}): TemplateOption {
  return { name, kind, parameters: [], perDevice: false, ...extra };
}

let el: HTMLElement;
function byId<T extends HTMLElement>(id: string): T {
  const found = el.querySelector<T>('#' + id);
  if (found === null) {
    throw new Error(`#${id} not found`);
  }
  return found;
}
function change(fixture: ComponentFixture<unknown>, id: string, value: string): void {
  const control = byId<HTMLInputElement | HTMLSelectElement>(id);
  control.value = value;
  control.dispatchEvent(new Event('change'));
  fixture.detectChanges();
}
function click(fixture: ComponentFixture<unknown>, id: string): void {
  byId(id).click();
  fixture.detectChanges();
}

function setup(tools: ConfigurationTools | null = null, options: TemplateOption[] = []) {
  TestBed.configureTestingModule({
    imports: [...testImports],
    providers: [...testProviders, AdventureContext, SectionContext,
      { provide: EngineLoaderService, useValue: { loadGraphicsTools: () => Promise.resolve(null), loadConfigurationTools: () => Promise.resolve(tools) } }]
  });
  const context = TestBed.inject(SectionContext);
  context.templateOptions.set(options);
  return { context, adventure: TestBed.inject(AdventureContext) };
}

describe('Template library (spec: configuration-templates)', () => {
  function createLibrary(value: unknown[] = []) {
    const library = TemplateLibrary.from(value);
    const fixture = TestBed.createComponent(TemplateLibraryComponent);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('library', library);
    fixture.componentRef.setInput('key', 't');
    fixture.detectChanges();
    return { fixture, library };
  }

  function addTemplate(fixture: ComponentFixture<unknown>, name: string, kind: string) {
    byId<HTMLInputElement>('t_newName').value = name;
    change(fixture, 't_newKind', kind);
    click(fixture, 't_add');
  }

  it('saves an item archetype with a parameter (Item archetype with a parameter)', () => {
    setup();
    const { fixture, library } = createLibrary();
    addTemplate(fixture, 'golden', 'fruit_item');

    change(fixture, 't_0_item_add_score_mode', 'number');
    change(fixture, 't_0_item_add_score', '20');
    click(fixture, 't_0_pickParam');
    expect(el.querySelector('.pick-hint')).not.toBeNull();
    click(fixture, 't_0_item_add_score');
    expect(el.querySelector('.picked-field')?.textContent).toBe('When it is eaten › Score (now 20)');
    byId<HTMLInputElement>('t_0_pickedName').value = 'points';
    click(fixture, 't_0_addPicked');

    expect(library.getSnakeParams()).toEqual([{
      template_name: 'golden', _editor: { kind: 'fruit_item' },
      template_value: { on_eat: { add_score: { template_parameter: 'points', default_value: 20 } } }
    }]);
    expect(el.querySelector('.pick-field')).toBeNull();
    expect(el.querySelector('.template-parameter')?.textContent).toContain('When it is eaten › Score comes from parameter');
  });

  it('picks a field by clicking it without changing it, in a strategy row too, and an unset one has no default', () => {
    setup();
    const { fixture, library } = createLibrary();
    addTemplate(fixture, 'golden', 'fruit_item');
    click(fixture, 't_0_fail_addSearch');
    change(fixture, 't_0_fail_0_margin', '5');
    const stays = byId<HTMLInputElement>('t_0_item_stays');
    const checked = stays.checked;

    click(fixture, 't_0_pickParam');
    click(fixture, 't_0_item_stays');
    expect(stays.checked).toBe(checked);
    expect(el.querySelector('.picked-field')?.textContent).toBe('When it is eaten › Removed from the board when eaten (not set)');
    click(fixture, 't_0_fail_0_margin');
    expect(el.querySelector('.picked-field')?.textContent).toBe('When it cannot be placed › 1. Search › Minimum distance (cells) (now 5)');
    // only the last field clicked is highlighted
    expect(Array.from(el.querySelectorAll('.param-picked'), node => node.getAttribute('data-param-field'))).toEqual(['margin']);
    byId<HTMLInputElement>('t_0_pickedName').value = 'distance';
    click(fixture, 't_0_addPicked');

    click(fixture, 't_0_pickParam');
    click(fixture, 't_0_item_stays');
    byId<HTMLInputElement>('t_0_pickedName').value = 'stays';
    click(fixture, 't_0_addPicked');

    const value = (library.getSnakeParams() as { template_value: Record<string, unknown> }[])[0];
    expect(value.template_value['fail']).toEqual([{ expand: false, margin: { template_parameter: 'distance', default_value: 5 } }]);
    expect(value.template_value['on_eat']).toEqual({ remove_item: { template_parameter: 'stays' } });

    click(fixture, 't_0_pickParam');
    click(fixture, 't_0_fail_0_margin');
    expect(el.querySelector('.picked-taken')).not.toBeNull();
    click(fixture, 't_0_stopPicking');
    expect(el.querySelector('.pick-field')).toBeNull();
    expect(el.querySelector('.param-picked')).toBeNull();
    expect(el.querySelector('.param-picking')).toBeNull();
  });

  it('starts an action template with one empty action and saves it once filled', () => {
    setup();
    const { fixture, library } = createLibrary();
    addTemplate(fixture, 'bump', 'action');

    // no unreadable `{}` row, and a single action: no button to add a second one
    expect(el.querySelector('app-templated-badge')).toBeNull();
    expect(el.querySelector('#t_0_actions_add')).toBeNull();
    expect(Array.from(byId<HTMLSelectElement>('t_0_actions_0_repeat').options).map(o => o.textContent?.trim()))
      .toEqual(['Default of where it is used', 'Always', 'Once', 'Up to']);

    change(fixture, 't_0_actions_0_scope', 'global');
    change(fixture, 't_0_actions_0_name', 'test_variable1');
    change(fixture, 't_0_actions_0_value', 'add_to_value');
    change(fixture, 't_0_actions_0_amount', '1');
    expect(library.getSnakeParams()).toEqual([{
      template_name: 'bump', _editor: { kind: 'action' },
      template_value: { global_condition_name: 'test_variable1', set_value: { add_to_value: 1 } }
    }]);
  });

  it('explains a parameter that is the whole condition, with and without a default', () => {
    setup();
    const { fixture, library } = createLibrary();
    addTemplate(fixture, 'gate', 'condition');

    click(fixture, 't_0_pickParam');
    el.querySelector<HTMLElement>('app-condition-editor')?.click();
    fixture.detectChanges();
    expect(el.querySelector('.picked-field')?.textContent).toBe('The whole condition (now true)');
    byId<HTMLInputElement>('t_0_pickedName').value = 'parametro_1';
    click(fixture, 't_0_addPicked');

    expect(el.querySelector('.template-parameter')?.textContent).toContain('The whole condition comes from parameter');
    expect(el.querySelector('.whole-parameter')?.textContent).toContain('The condition below is the default of parameter "parametro_1"');
    expect(library.getSnakeParams()).toEqual([{
      template_name: 'gate', _editor: { kind: 'condition' }, template_value: { template_parameter: 'parametro_1', default_value: true }
    }]);

    byId<HTMLInputElement>('t_0_param_0_default').click();
    fixture.detectChanges();
    expect(el.querySelector('.whole-parameter')?.textContent).toContain('Every use must give parameter "parametro_1"');
    expect(library.getSnakeParams()).toEqual([{
      template_name: 'gate', _editor: { kind: 'condition' }, template_value: { template_parameter: 'parametro_1' }
    }]);
  });

  it('marks a duplicate name invalid and does not save it (Duplicate name)', () => {
    setup();
    const { fixture, library } = createLibrary([{ template_name: 'golden', _editor: { kind: 'number' }, template_value: 1 }]);
    addTemplate(fixture, 'golden', 'number');

    expect(byId('t_1_name').classList).toContain('is-invalid');
    expect(el.querySelector('.name-invalid')).not.toBeNull();
    expect(library.getSnakeParams()).toEqual([{ template_name: 'golden', _editor: { kind: 'number' }, template_value: 1 }]);
  });

  it('keeps what is typed in a map section template when the section is saved without applying it', () => {
    setup();
    const { fixture, library } = createLibrary([{ template_name: 'night', _editor: { kind: 'map_section' }, template_value: {} }]);
    const context = fixture.debugElement.injector.get(SectionContext);

    let edited = 0;
    context.markEdited = () => { edited++; };
    fixture.detectChanges();
    expect(edited).toBe(0);

    click(fixture, 'define_color_variation_t_0_section');
    expect(edited).toBeGreaterThan(0);
    context.beforeSave.forEach(apply => apply());

    expect(library.getSnakeParams()).toEqual([{ template_name: 'night', _editor: { kind: 'map_section' }, template_value: { color_variation: 55 } }]);
  });

  it('shows each loaded template collapsed, with its name read-only, opens a new one and forces open a template with a repeated name', () => {
    setup();
    const { fixture } = createLibrary([
      { template_name: 'a', _editor: { kind: 'number' }, template_value: 1 },
      { template_name: 'b', _editor: { kind: 'number' }, template_value: 2 }
    ]);
    const body = (i: number) => byId(`t_${i}_toggle`).closest('.template-definition')!.querySelector<HTMLElement>('.template-body')!;

    expect([body(0).hidden, body(1).hidden]).toEqual([true, true]);
    click(fixture, 't_1_toggle');
    expect([body(0).hidden, body(1).hidden]).toEqual([true, false]);
    expect(byId('t_1_toggle').getAttribute('aria-expanded')).toBe('true');
    click(fixture, 't_1_toggle');
    expect(body(1).hidden).toBe(true);

    expect(byId<HTMLInputElement>('t_1_name').readOnly).toBe(true);
    click(fixture, 't_1_toggle');
    expect(byId<HTMLInputElement>('t_1_name').readOnly).toBe(false);
    click(fixture, 't_1_toggle');

    addTemplate(fixture, 'c', 'number');
    expect(body(2).hidden).toBe(false);
    expect(byId<HTMLInputElement>('t_2_name').readOnly).toBe(false);

    change(fixture, 't_0_name', 'b');
    expect(el.querySelectorAll('.name-invalid')).toHaveLength(1);
    expect([body(0).hidden, body(1).hidden].filter(hidden => !hidden)).toHaveLength(1);
  });

  it('offers exactly the template types (Choosing a type)', () => {
    setup();
    createLibrary();
    const options = Array.from(byId<HTMLSelectElement>('t_newKind').options);
    expect(options.map(o => o.value)).toEqual(['action', 'action_list', 'axis_position', 'condition', 'fail_strategy', 'fail_strategy_list',
      'fruit_item', 'map_section', 'number', 'quantity']);
    // in alphabetical order of their labels
    const labels = options.map(o => o.textContent?.trim() ?? '');
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b)));
    expect(TEMPLATE_KINDS.length).toBe(10);
  });

  it('keeps an untyped template unchanged and offers the types its body fits (Hand-written template)', async () => {
    setup(fakeTools({}));
    const { fixture, library } = createLibrary([{ template_name: 'speed', template_value: 5 }]);
    expect(el.querySelector('.untyped-template')).not.toBeNull();
    await new Promise(resolve => setTimeout(resolve));
    fixture.detectChanges();

    const kinds = Array.from(byId<HTMLSelectElement>('t_0_giveType').options).map(o => o.value);
    expect(kinds).toEqual(['', 'axis_position', 'number', 'quantity']);
    expect(library.getSnakeParams()).toEqual([{ template_name: 'speed', template_value: 5 }]);
    change(fixture, 't_0_giveType', 'number');
    expect(library.getSnakeParams()).toEqual([{ template_name: 'speed', _editor: { kind: 'number' }, template_value: 5 }]);
  });

  it('keeps a hand-written template use in game_speed (Hand-written template)', () => {
    const section = new MapParameters();
    const value = { define_templates: [{ template_name: 'fast', template_value: 30 }], game_speed: { template: 'fast' } };
    section.loadConfiguration(value);
    expect(section.isTemplated('game_speed')).toBe(true);
    expect(section.getSnakeParams()).toEqual(value);
  });
});

describe('Template uses (spec: configuration-templates)', () => {
  it('bases an item on an archetype with a parameter and its own x (Archetype with override)', () => {
    setup(null, [option('golden', 'fruit_item', { parameters: [{ path: ['on_eat', 'add_score'], name: 'points', hasDefault: true, extra: {} }] }),
      option('slow', 'condition')]);
    const fruit = new FruitData();
    fruit.loadConfiguration({ x: 7 });
    const fixture = TestBed.createComponent(FruitListDetailComponent);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('fruit', fruit);
    fixture.detectChanges();

    expect(Array.from(byId<HTMLSelectElement>(`item_${fruit.id}_baseNew`).options).map(o => o.value)).toEqual(['', 'golden']);
    change(fixture, `item_${fruit.id}_baseNew`, 'golden');
    change(fixture, `item_${fruit.id}_base_param_points`, '50');

    expect(fruit.getSnakeParams()).toEqual({ template: { template_name: 'golden', points: 50 }, x: 7 });

    // the button inside the template box stops using it: the item keeps its own values
    const remove = byId(`item_${fruit.id}_baseRemove`);
    expect(remove.closest('.template-use')).not.toBeNull();
    expect(remove.textContent?.trim()).toBe('Stop using this template');
    click(fixture, `item_${fruit.id}_baseRemove`);
    expect(fruit.getSnakeParams()).toEqual({ x: 7 });
  });

  it('combines item templates in order, saved as t_complement (Combining templates)', () => {
    setup(null, [option('golden', 'fruit_item', { parameters: [{ path: ['on_eat', 'add_score'], name: 'points', hasDefault: true, extra: {} }] }),
      option('heavy', 'fruit_item'), option('shy', 'fruit_item')]);
    const fruit = new FruitData();
    fruit.loadConfiguration({ x: 7 });
    const fixture = TestBed.createComponent(FruitListDetailComponent);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('fruit', fruit);
    fixture.detectChanges();
    const addLabel = () => el.querySelector(`label[for="item_${fruit.id}_baseNew"]`)?.textContent?.trim();

    expect(addLabel()).toBe('Based on template');
    change(fixture, `item_${fruit.id}_baseNew`, 'golden');
    change(fixture, `item_${fruit.id}_base_param_points`, '50');
    expect(fruit.getSnakeParams()).toEqual({ template: { template_name: 'golden', points: 50 }, x: 7 });

    // once one is used, the control tells how a second one combines, and offers only the unused templates
    expect(addLabel()).toBe('Combine with another template');
    expect(el.querySelector('.combine-help')?.textContent).toContain('replace theirs');
    expect(Array.from(byId<HTMLSelectElement>(`item_${fruit.id}_baseNew`).options).map(o => o.value)).toEqual(['', 'heavy', 'shy']);
    change(fixture, `item_${fruit.id}_baseNew`, 'heavy');
    expect(fruit.getSnakeParams()).toEqual({ t_complement: [{ template: { template_name: 'golden', points: 50 } }, { template: 'heavy' }], x: 7 });
    expect(el.querySelector('.bases-help')?.textContent).toContain('from top to bottom');

    click(fixture, `item_${fruit.id}_base_1Up`);
    expect(fruit.getSnakeParams()).toEqual({ t_complement: [{ template: 'heavy' }, { template: { template_name: 'golden', points: 50 } }], x: 7 });

    // back to one template: saved as a plain template use again
    click(fixture, `item_${fruit.id}_baseRemove`);
    expect(fruit.getSnakeParams()).toEqual({ template: { template_name: 'golden', points: 50 }, x: 7 });
  });

  it('loads a t_complement list of templates, and keeps one it cannot read (Combining templates)', () => {
    const readable = { t_complement: [{ template: 'a' }, { template: { template_name: 'b', p: 1 } }], x: 2, _editor: { name: 'Combo' } };
    const fruit = new FruitData();
    fruit.loadConfiguration(readable);
    expect(fruit.bases.map(use => use.name)).toEqual(['a', 'b']);
    expect(fruit.clone().getSnakeParams()).toEqual(readable);

    for (const kept of [
      { t_complement: [{ template: 'a' }, { base_template: 'b' }], x: 2 },
      { t_complement: [{ template: 'a' }, { y: 3 }] },
      { t_complement: { template: 'a' } },
      { template: 'a', t_complement: [{ template: 'b' }] }
    ]) {
      const odd = new FruitData();
      odd.loadConfiguration(kept);
      expect(odd.bases).toEqual([]);
      expect(odd.getSnakeParams()).toEqual(kept);
    }

    setup(null, [option('a', 'fruit_item')]);
    const odd = new FruitData();
    odd.loadConfiguration({ t_complement: [{ template: 'a' }, { y: 3 }] });
    const fixture = TestBed.createComponent(FruitListDetailComponent);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('fruit', odd);
    fixture.detectChanges();
    expect(el.querySelector('.kept-complement app-templated-badge')).not.toBeNull();
    expect(el.querySelector(`#item_${odd.id}_baseNew`)).toBeNull();
  });

  it('lists only condition templates for a condition node (Only matching types)', () => {
    setup(null, [option('golden', 'fruit_item'), option('door open', 'condition'), option('key', 'condition')]);
    const condition = Condition.of('variable');
    const fixture = TestBed.createComponent(ConditionEditorComponent);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('condition', condition);
    fixture.componentRef.setInput('key', 'c');
    fixture.detectChanges();

    const type = el.querySelector<HTMLSelectElement>('[id$="_type"]');
    if (type === null) {
      throw new Error('no type select');
    }
    type.value = 'template';
    type.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const select = el.querySelector<HTMLSelectElement>('[id$="_use_template"]');
    expect(Array.from(select?.options ?? []).map(o => o.value)).toEqual(['door open', 'key']);
    expect(condition.getSnakeParams()).toEqual({ template: 'door open' });
  });

  it('sees templates of its own map and the global sections only (Visibility)', () => {
    const entries = collectTemplateEntries({
      general_configurations: { general: { define_templates: { template_name: 'global', template_value: 1 } } },
      custom_maps: [{}, { general: { define_templates: [{ template_name: 'map2', template_value: 1 }] } }, {}]
    });
    expect(visibleTemplates(entries, 1, 'desktop').map(o => o.name)).toEqual(['map2', 'global']);
    expect(visibleTemplates(entries, 2, 'general').map(o => o.name)).toEqual(['global']);
    expect(visibleTemplates(entries, null, 'general').map(o => o.name)).toEqual(['global']);
  });

  it('bases maps on a profile, with their own values on top (Boss maps)', () => {
    const boss = new MapParameters();
    boss.loadConfiguration({ template: 'boss' });
    const own = new MapParameters();
    own.loadConfiguration({ template: 'boss' });
    own.gameSpeed = 9;
    expect(boss.getSnakeParams()).toEqual({ template: 'boss' });
    expect(own.getSnakeParams()).toEqual({ template: 'boss', game_speed: 9 });
    expect(own.profile?.name).toBe('boss');
  });

  it('renames the uses of a renamed template (Renaming)', () => {
    const configuration = {
      custom_maps: [{ general: { fruit_list: [{ template: 'golden' }, { template: { template_name: 'golden', points: 5 } }, { template: 'other' }] } }]
    };
    expect(findTemplateUses(configuration, 'golden', null, 'general')).toEqual(['custom_maps[0].general.fruit_list[0]', 'custom_maps[0].general.fruit_list[1]']);
    expect(applyTemplateRenames(configuration, [{ from: 'golden', to: 'gold', mapIndex: null, device: 'general' }])).toEqual({
      custom_maps: [{ general: { fruit_list: [{ template: 'gold' }, { template: { template_name: 'gold', points: 5 } }, { template: 'other' }] } }]
    });
  });
});

describe('Previews and device-specific values (spec: configuration-templates)', () => {
  it('shows what an archetype resolves to (Preview of an archetype)', async () => {
    const seen: unknown[] = [];
    const { context } = setup(fakeTools({ desktop: { x: 7, y: 3, on_eat: { add_score: 50 } }, mobile: { x: 7, y: 3, on_eat: { add_score: 50 } } }, seen));
    context.place.set({ mapIndex: 1, device: 'general' });
    const fixture = TestBed.createComponent(TemplatePreviewComponent);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('value', { template: { template_name: 'golden', points: 50 }, x: 7 });
    fixture.componentRef.setInput('kind', 'fruit_item');
    fixture.detectChanges();
    await new Promise(resolve => setTimeout(resolve));
    fixture.detectChanges();

    expect(el.querySelector('.preview-value')?.textContent).toBe('x 7, y 3, score 50');
    expect(seen[0]).toEqual({ custom_maps: [{}, { general: { _editor_preview: { template: { template_name: 'golden', points: 50 }, x: 7 } } }] });
  });

  it("uses a position template in an item's x and previews both devices (Region per device)", async () => {
    const { context } = setup(fakeTools({ desktop: { from: 2, to: 30 }, mobile: { from: 2, to: 20 } }),
      [option('zone', 'axis_position', { perDevice: true })]);
    context.place.set({ mapIndex: 0, device: 'general' });
    const fruit = new FruitData();
    fruit.loadConfiguration({ y: 4 });
    const fixture = TestBed.createComponent(FruitListDetailComponent);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('fruit', fruit);
    fixture.detectChanges();

    change(fixture, `item_${fruit.id}_x_mode`, 'template');
    expect(fruit.getSnakeParams()).toEqual({ x: { template: 'zone' }, y: 4 });
    await new Promise(resolve => setTimeout(resolve));
    fixture.detectChanges();

    const lines = Array.from(el.querySelectorAll('.preview-line')).map(line => line.textContent?.replace(/\s+/g, ' ').trim());
    expect(lines).toEqual(['desktop{"from":2,"to":30}', 'mobile{"from":2,"to":20}']);
  });
});

describe('Position set by an item template', () => {
  async function render(item: unknown, resolved: unknown) {
    const seen: unknown[] = [];
    const { context } = setup(fakeTools({ desktop: resolved, mobile: resolved }, seen), [option('gold', 'fruit_item')]);
    context.place.set({ mapIndex: 0, device: 'general' });
    const fruit = new FruitData();
    fruit.loadConfiguration(item);
    const fixture = TestBed.createComponent(FruitListDetailComponent);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('fruit', fruit);
    fixture.detectChanges();
    await new Promise(resolve => setTimeout(resolve));
    fixture.detectChanges();
    return { fixture, fruit, seen };
  }

  it('warns that the template position is not used while the item has its own, and resolves the templates alone', async () => {
    const { fixture, fruit, seen } = await render({ template: 'gold', x: 1, y: 2 }, { x: 10, y: 3 });
    expect(seen[0]).toEqual({ custom_maps: [{ general: { _editor_preview: { template: 'gold' } } }] });
    expect(el.querySelector('.template-position-ignored')?.textContent).toContain('not used for x and y');

    change(fixture, `item_${fruit.id}_x_mode`, 'unset');
    expect(el.querySelector('.template-position-ignored')?.textContent).toContain('not used for y: this item has its own');
  });

  it('says nothing when the template sets no position', async () => {
    await render({ template: 'gold', x: 1, y: 2 }, { on_eat: { add_score: 5 } });
    expect(el.querySelector('.template-position-ignored')).toBeNull();
  });
});

describe('Board items from templates (spec: configuration-templates)', () => {
  it('saves copies and shows the item once with ×5 (Five copies)', () => {
    setup();
    const fruit = new FruitData();
    fruit.loadConfiguration({ x: 1, y: 2 });
    const fixture = TestBed.createComponent(FruitListDetailComponent);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('fruit', fruit);
    fixture.detectChanges();
    change(fixture, `item_${fruit.id}_repeat`, '5');
    expect(fruit.getSnakeParams()).toEqual({ x: 1, y: 2, t_repeat: 5 });

    const element = TestBed.createComponent(FruitListElementComponent);
    element.componentRef.setInput('fruit', fruit);
    element.componentRef.setInput('isSelected', false);
    element.componentRef.setInput('enableSort', true);
    element.detectChanges();
    expect((element.nativeElement as HTMLElement).querySelector('.repeat-badge')?.textContent).toBe('×5');
  });

  it('wraps a shuffled list in t_random_order (Shuffling on)', () => {
    const walls = new WallParameters();
    walls.loadConfiguration({ walls: [[0, 0], [0, 0]], fruit_list: [{ x: 0 }, { x: 1 }, { y: 1 }] });
    walls.shuffleFruitList = true;
    expect(walls.getSnakeParams().fruit_list).toEqual({ t_random_order: [{ x: 0 }, { x: 1 }, { y: 1 }] });
    walls.shuffleFruitList = false;
    expect(walls.getSnakeParams().fruit_list).toEqual([{ x: 0 }, { x: 1 }, { y: 1 }]);
  });
});
