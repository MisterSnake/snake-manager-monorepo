import { ComponentFixture, TestBed } from '@angular/core/testing';
import { sampleGraphic, stubEngine } from '../../../testing/graphics';
import { testImports, testProviders } from '../../../testing/test-setup';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { FruitData } from '../../models/FruitData';
import { TemplateDefinition } from '../../models/templateLibrary';
import { fieldLabel } from '../../models/parameterFields';
import { asRecord } from '../../utils';
import { AdventureContext } from '../../variables/adventure-context';
import { collectTemplateEntries, visibleTemplates } from '../../variables/template-registry';
import { FruitListDetailComponent } from '../fruit-list-detail/fruit-list-detail.component';
import { SectionContext } from '../section-parameters/section-context';
import { TemplateDefinitionEditorComponent } from '../template-definition-editor/template-definition-editor.component';

const plain = (name: string, kind: string, size: number) => ({
  template_name: name, _editor: { kind, parameters: [{ name: 'size', label: 'Size', type: 'number', min: 10, max: 100 }] },
  template_value: { animation: [{ sphere: { size: { template_parameter: 'size', default_value: size } } }] }
});
const configuration = {
  general_configurations: {
    general: {
      define_templates: [plain('Coin', 'graphic_item', 50), plain('Sparks', 'graphic_effect', 40),
        { template_name: 'gold', _editor: { kind: 'fruit_item' }, template_value: { graphic: { entity: { template: 'Coin' } } } }]
    }
  }
};

describe('Graphic of an item (spec: graphic-assignment)', () => {
  let stub: ReturnType<typeof stubEngine>;
  let element: HTMLElement;
  let fixture: ComponentFixture<unknown>;

  beforeEach(() => {
    stub = stubEngine();
    TestBed.configureTestingModule({
      imports: [...testImports], providers: [...testProviders, AdventureContext, SectionContext, { provide: EngineLoaderService, useValue: stub.loader }]
    });
    TestBed.inject(AdventureContext).update(configuration);
    const context = TestBed.inject(SectionContext);
    context.templateOptions.set(visibleTemplates(collectTemplateEntries(configuration), null, 'general'));
    context.itemGraphics.set({ named: value => value, inherited: role => role === 'on_eat' ? { source: 'this section', value: { template: 'Sparks' } } : null });
  });

  async function settle() {
    for (let i = 0; i < 4; i++) {
      fixture.detectChanges();
      await new Promise(resolve => setTimeout(resolve));
    }
    fixture.detectChanges();
  }
  async function item(value: object) {
    const fruit = new FruitData();
    fruit.loadConfiguration(value);
    fixture = TestBed.createComponent(FruitListDetailComponent);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('fruit', fruit);
    await settle();
    return fruit;
  }
  async function click(selector: string) {
    element.querySelector<HTMLButtonElement>(selector)!.click();
    await settle();
  }
  const slotText = (role: string) => element.querySelector(`[data-param-field="graphic.${role}"]`)!.textContent;

  it('takes a graphic and no effect, which stays the default one (Golden fruit)', async () => {
    const fruit = await item({ x: 1, y: 2 });
    expect(slotText('entity')).toContain('Game default');
    await click('[id$="_graphic_entity_choose"]');
    await click('[data-option="Coin"]');
    expect(fruit.getSnakeParams()).toEqual({ x: 1, y: 2, graphic: { entity: { template: 'Coin' } } });
    expect(slotText('entity')).toContain('Coin');
    expect(slotText('on_eat')).toContain('From this section');
  });

  it('draws each item with its own values (Two sizes of one graphic)', async () => {
    const drawn = () => stub.previews.map(({ definition }) => JSON.stringify(definition['animation'])).filter(text => !text.includes('40'));
    for (const size of [60, 100]) {
      const fruit = await item({ x: 1, y: 2, graphic: { entity: { template: 'Coin' } } });
      await click('[id$="_graphic_entity_adjust"]');
      const range = element.querySelector<HTMLInputElement>('[data-name="size"] input')!;
      range.value = String(size);
      range.dispatchEvent(new Event('input'));
      await settle();
      expect(fruit.getSnakeParams()['graphic']).toEqual({ entity: { template: { template_name: 'Coin', size } } });
    }
    expect(drawn()).toEqual([60, 60, 100, 100].map(size => `[{"sphere":{"size":${size}}}]`));
  });

  it("shows the graphic of the item's template until the item has one of its own", async () => {
    await item({ x: 1, y: 2, template: 'gold' });
    expect(slotText('entity')).toContain("From the item's template");
    await click('[id$="_graphic_on_eat_choose"]');
    await click('[data-option="Sparks"]');
    // the item's own `graphic` replaces the template's as a whole
    expect(slotText('entity')).toContain('Game default');
  });

  it("has the game's fruit with its own colour, before the one of its template (Game's fruit in one item)", async () => {
    const fruit = await item({ x: 1, y: 2, template: 'gold' });
    expect(element.querySelector('[id$="_graphic_entity_adjust"]')).toBeNull();
    await click('[id$="_graphic_entity_choose"]');
    await click('[data-option="default"]');
    expect(fruit.getSnakeParams()['graphic']).toEqual({ entity: { default_graphic: {} } });
    await click('[id$="_graphic_entity_adjust"]');
    await click('[id$="_entity_default_color_define"]');
    expect(fruit.getSnakeParams()['graphic']).toEqual({ entity: { default_graphic: { color: { red: 150, green: 0, blue: 0 } } } });
    expect(Array.from(element.querySelectorAll('[data-setting] label'), label => label.textContent)).toEqual(['Fruit', 'Leaves', 'Stem', 'Light colors', 'Softness']);
    await click('[id$="_graphic_entity_ok"]');
    await click('[id$="_graphic_on_eat_choose"]');
    await click('[data-param-field="graphic.on_eat"] [data-option="default"]');
    await click('[id$="_graphic_on_eat_adjust"]');
    await click('[id$="_on_eat_default_color_define"]');
    // its effect is its own, instead of the one of its map (Two fruits)
    expect(asRecord(fruit.getSnakeParams()['graphic'])['on_eat']).toEqual({ default_graphic: { color: { red: 150, green: 20, blue: 20 } } });
    expect(element.querySelector('[data-param-field="graphic.on_eat"] .graphic-slot-replaces')!.textContent).toBe('Instead of the one from this section');
  });

  it('lets one of its two graphics be edited at a time (Item)', async () => {
    await item({ x: 1, y: 2 });
    const effect = () => Array.from(element.querySelectorAll<HTMLButtonElement>('[data-param-field="graphic.on_eat"] .graphic-slot-actions button'), button => button.disabled);
    expect(effect()).toEqual([false, false]);
    await click('[id$="_graphic_entity_choose"]');
    expect(effect()).toEqual([true, true]);
    expect(element.querySelector('[data-param-field="graphic.on_eat"] .graphic-slot-actions')!.getAttribute('title')).toBe('Finish editing Graphic first');
    await click('[id$="_graphic_entity_cancel"]');
    expect(effect()).toEqual([false, false]);
  });

  it('puts back the value of an item on Cancel', async () => {
    const fruit = await item({ x: 1, y: 2, graphic: { template: 'Coin' } });
    await click('[id$="_graphic_entity_adjust"]');
    const range = element.querySelector<HTMLInputElement>('[data-name="size"] input')!;
    range.value = '77';
    range.dispatchEvent(new Event('input'));
    await settle();
    expect(JSON.stringify(fruit.getSnakeParams())).toContain('77');
    await click('[id$="_graphic_entity_cancel"]');
    expect(fruit.getSnakeParams()).toEqual({ x: 1, y: 2, graphic: { template: 'Coin' } });
  });

  it('ends the edit when its section is saved, not when it is written for a draft', async () => {
    const context = TestBed.inject(SectionContext);
    await item({ x: 1, y: 2 });
    await click('[id$="_graphic_entity_adjust"]');
    const save = async () => { context.beforeSave.forEach(apply => apply()); await settle(); };
    context.draft = { keep: () => undefined, rename: () => undefined };
    await save();
    expect(element.querySelector('[id$="_graphic_entity_ok"]')).not.toBeNull();
    context.draft = null;
    await save();
    expect(element.querySelector('[id$="_graphic_entity_ok"]')).toBeNull();
  });

  describe('Fruit template body', () => {
    async function body(value: unknown, inner: object[] = []) {
      const definition = TemplateDefinition.fromConfiguration({ template_name: 'gold', _editor: { kind: 'fruit_item' }, template_value: value, inner_templates: inner });
      fixture = TestBed.createComponent(TemplateDefinitionEditorComponent);
      element = fixture.nativeElement as HTMLElement;
      fixture.componentRef.setInput('definition', definition);
      fixture.componentRef.setInput('key', 'd');
      await settle();
      return definition;
    }

    it('takes a graphic, one of its inner templates too', async () => {
      const gem = sampleGraphic('graphic_item');
      const definition = await body({}, [{ template_name: 'Gem', _editor: { kind: 'graphic_item' }, template_value: gem.template }, ...gem.inner_templates]);
      await click('[id$="_graphic_entity_choose"]');
      const offered = Array.from(element.querySelectorAll<HTMLElement>('.graphic-option'), option => option.dataset['option']);
      expect(offered).toEqual(['default', 'Coin', 'inner:Gem']);
      await click('[data-option="inner:Gem"]');
      expect(definition.value).toEqual({ graphic: { entity: { inner_template: 'Gem' } } });
      expect(slotText('on_eat')).toContain('the item or its map decides');
    });

    it('can make its graphic a parameter by clicking it', async () => {
      const definition = await body({ graphic: { entity: { template: 'Coin' } } });
      await click('#d_pickParam');
      element.querySelector('[data-param-field="graphic.entity"] .graphic-slot-label')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await settle();
      (fixture.componentInstance as TemplateDefinitionEditorComponent).addPicked('look');
      expect(definition.value).toEqual({ graphic: { entity: { template_parameter: 'look', default_value: { template: 'Coin' } } } });
    });

    it('makes the whole colour a parameter by clicking one of its steps', async () => {
      const color = { darken: { color: '{{map_base_color}}', quantity: 20 } };
      const definition = await body({ graphic: { entity: { default_graphic: { color } } } });
      await click('[id$="_graphic_entity_adjust"]');
      await click('[id$="_default_color_steps"]');
      await click('#d_pickParam');
      element.querySelector('[data-setting="color"] .step input[type="range"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await settle();
      expect(element.textContent).toContain("Look › Graphic › Game's default › Fruit");
      (fixture.componentInstance as TemplateDefinitionEditorComponent).addPicked('color');
      await settle();
      expect(definition.value).toEqual({ graphic: { entity: { default_graphic: { color: { template_parameter: 'color', default_value: color } } } } });
    });

    it("can make a setting of the game's fruit a parameter, by its own name (Colour as a parameter)", async () => {
      const definition = await body({ graphic: { entity: { default_graphic: { color: { red: 200, green: 200, blue: 0 } } } } });
      await click('[id$="_graphic_entity_adjust"]');
      await click('#d_pickParam');
      element.querySelector('[data-setting="color"] input[type="color"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await settle();
      expect(element.textContent).toContain("Look › Graphic › Game's default › Fruit");
      (fixture.componentInstance as TemplateDefinitionEditorComponent).addPicked('color');
      await settle();
      // one that is not set has no default
      await click('#d_pickParam');
      element.querySelector('[data-setting="softness"] label')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await settle();
      (fixture.componentInstance as TemplateDefinitionEditorComponent).addPicked('fade');
      expect(definition.value).toEqual({ graphic: { entity: { default_graphic: {
        color: { template_parameter: 'color', default_value: { red: 200, green: 200, blue: 0 } }, softness: { template_parameter: 'fade' }
      } } } });
    });

    it("can make a setting of the game's effect a parameter (Duration as a parameter)", async () => {
      const definition = await body({ graphic: { on_eat: { default_graphic: { duration: 20 } } } });
      await click('[id$="_graphic_on_eat_adjust"]');
      await click('#d_pickParam');
      element.querySelector('[data-setting="duration"] input[type="range"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await settle();
      expect(element.textContent).toContain("Look › Effect when eaten › Game's default › Duration");
      (fixture.componentInstance as TemplateDefinitionEditorComponent).addPicked('turns');
      expect(definition.value).toEqual({ graphic: { on_eat: { default_graphic: { duration: { template_parameter: 'turns', default_value: 20 } } } } });
    });
  });

  it('names its fields as the editor does', () => {
    expect(fieldLabel({}, ['graphic', 'entity'], 'fruit_item')).toBe('Look › Graphic');
    expect(fieldLabel({}, ['graphic', 'on_eat'], 'fruit_item')).toBe('Look › Effect when eaten');
    expect(fieldLabel({}, ['graphic', 'on_eat', 'default_graphic', 'color'], 'fruit_item')).toBe("Look › Effect when eaten › Game's default › Color");
    expect(fieldLabel({}, ['on_eat', 'add_score'], 'fruit_item')).toBe('When it is eaten › Score');
    expect(fieldLabel({}, ['appearance', 'graphic_defaults', 'walls', 'on_player_crash'], 'map_section')).toBe('Map graphics › Graphics › Walls › Crash effect');
  });
});
