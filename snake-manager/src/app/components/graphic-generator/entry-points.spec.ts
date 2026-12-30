import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { sampleGraphic, stubEngine } from '../../../testing/graphics';
import { testImports, testProviders } from '../../../testing/test-setup';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { FruitData } from '../../models/FruitData';
import { GeneratedGraphic } from '../../models/graphicGeneration';
import { SectionGraphics } from '../../models/sectionGraphics';
import { GraphicKind, TemplateLibrary } from '../../models/templateLibrary';
import { TemplateUse } from '../../models/templateUse';
import { GraphicGenerationService } from '../../services/graphic-generation.service';
import { AdventureContext } from '../../variables/adventure-context';
import { ItemGraphicsComponent } from '../item-graphics/item-graphics.component';
import { MyTemplatesComponent } from '../my-templates/my-templates.component';
import { PublicTemplateDetailComponent } from '../public-template-detail/public-template-detail.component';
import { SectionContext } from '../section-parameters/section-context';
import { SectionGraphicsComponent } from '../section-graphics/section-graphics.component';
import { TemplateLibraryComponent } from '../template-library/template-library.component';
import { UserTemplateDetailComponent } from '../user-template-detail/user-template-detail.component';

const quotaUrl = `${environment.baseUrl}/graphic-generations/quota`;
const generated = (type: GraphicKind, name: string): GeneratedGraphic => {
  const { description, template, inner_templates, parameter_info } = sampleGraphic(type);
  return { template_type: type, name, description, template, inner_templates, parameter_info };
};
const use = (name: string) => TemplateUse.fromConfiguration({ template: name })!;

describe('Where a graphic can be generated (spec: graphic-generation)', () => {
  let service: GraphicGenerationService;

  function setUp(more: object[] = []) {
    TestBed.configureTestingModule({
      imports: [...testImports],
      providers: [...testProviders, AdventureContext, SectionContext, { provide: EngineLoaderService, useValue: stubEngine().loader }, ...more]
    });
    service = TestBed.inject(GraphicGenerationService);
  }
  async function settle(fixture: ComponentFixture<unknown>) {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await new Promise(resolve => setTimeout(resolve));
    }
    fixture.detectChanges();
  }
  async function click(fixture: ComponentFixture<unknown>, selector: string) {
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(selector)!.click();
    await settle(fixture);
  }
  async function renderLibrary(entries: unknown[] = []) {
    const library = TemplateLibrary.from(entries);
    const fixture = TestBed.createComponent(TemplateLibraryComponent);
    fixture.componentRef.setInput('library', library);
    fixture.componentRef.setInput('key', 't');
    await settle(fixture);
    return { fixture, library, element: fixture.nativeElement as HTMLElement };
  }
  async function renderSection(graphics = new SectionGraphics(undefined)) {
    const fixture = TestBed.createComponent(SectionGraphicsComponent);
    fixture.componentRef.setInput('graphics', graphics);
    fixture.componentRef.setInput('key', 's');
    await settle(fixture);
    return { fixture, graphics, element: fixture.nativeElement as HTMLElement };
  }

  it('adds an accepted graphic to the section, to be saved with it (Map template)', async () => {
    setUp();
    const { fixture, library, element } = await renderLibrary();
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);
    await click(fixture, '#t_generate');
    const target = service.target()!;
    expect(target.kind).toBeUndefined();
    const wall = generated('graphic_wall', 'Bricks');
    target.library!.addGraphics([wall], 'g1');
    await settle(fixture);
    expect(changed).toHaveBeenCalled();
    expect(library.getSnakeParams()).toEqual([{
      template_name: 'Bricks', _editor: { kind: 'graphic_wall', description: wall.description, parameters: wall.parameter_info },
      template_value: wall.template, ...(wall.inner_templates.length > 0 && { inner_templates: wall.inner_templates })
    }]);
    expect(target.library!.taken('Bricks')).toBe(true);
    // it can be used before it is saved, but not renamed: only saved uses are
    const context = TestBed.inject(SectionContext);
    expect(context.templatesOfKind('graphic_wall').map(option => option.name)).toEqual(['Bricks']);
    expect(element.querySelector<HTMLInputElement>('#t_0_name')!.readOnly).toBe(true);
    TestBed.inject(AdventureContext).update({ general_configurations: { general: { define_templates: library.getSnakeParams() } } });
    await settle(fixture);
    expect(element.querySelector<HTMLInputElement>('#t_0_name')!.readOnly).toBe(false);
    expect(context.graphicLibrary()!.unsaved()).toEqual([]);
  });

  it('is not offered for the inner templates of a template', async () => {
    setUp();
    const { fixture, element } = await renderLibrary([{ template_name: 'A', _editor: { kind: 'fruit_item' }, template_value: {} }]);
    fixture.componentRef.setInput('container', TemplateLibrary.from([]).definitions[0] ?? fixture.componentInstance.library().definitions[0]);
    await settle(fixture);
    expect(element.querySelector('#t_generate')).toBeNull();
  });

  it("uses an accepted graphic in the map's walls (From a map's walls)", async () => {
    setUp();
    const { library } = await renderLibrary();
    const { fixture, graphics, element } = await renderSection();
    await click(fixture, '#s_wallsToggle');
    await click(fixture, '#s_walls_entity_generate');
    const target = service.target()!;
    expect(target).toMatchObject({ kind: 'graphic_wall', pair: false });
    target.library!.addGraphics([generated('graphic_wall', 'Bricks')], 'g1');
    target.use!(new Map([['graphic_wall', use('Bricks')]]));
    await settle(fixture);
    expect(library.definitions.map(definition => definition.name)).toEqual(['Bricks']);
    expect(graphics.getSnakeParams()).toEqual({ graphic_defaults: { walls: { entity: { template: 'Bricks' } } } });
    const slot = Array.from(element.querySelectorAll('.graphic-slot')).find(item => item.textContent!.includes('Bricks'))!;
    expect(slot.querySelector('.graphic-slot-name')!.textContent).toBe('Bricks');
  });

  it('is used in its place while another one is being adjusted, which goes on (Generated graphic for another place)', async () => {
    setUp();
    const { fixture, graphics, element } = await renderSection();
    await click(fixture, '#s_wallsToggle');
    await click(fixture, '#s_elementsToggle');
    await click(fixture, '#s_walls_entity_generate');
    const target = service.target()!;
    await click(fixture, '#s_snake_head_adjust');
    await click(fixture, '#s_snake_head_default_color_define');
    target.use!(new Map([['graphic_wall', use('Bricks')]]));
    await settle(fixture);
    expect(graphics.slot({ entity: 'walls', role: 'entity' }).use?.name).toBe('Bricks');
    expect(element.querySelector('#s_snake_head_ok')).not.toBeNull();
    await click(fixture, '#s_snake_head_cancel');
    expect(graphics.getSnakeParams()).toEqual({ graphic_defaults: { walls: { entity: { template: 'Bricks' } } } });
  });

  it('replaces the graphic of the place being adjusted, and ends that', async () => {
    setUp();
    const { fixture, graphics, element } = await renderSection();
    await click(fixture, '#s_elementsToggle');
    await click(fixture, '#s_item_entity_generate');
    const target = service.target()!;
    await click(fixture, '#s_item_entity_adjust');
    await click(fixture, '#s_item_entity_default_color_define');
    target.use!(new Map([['graphic_item', use('Coin')]]));
    await settle(fixture);
    expect(graphics.getSnakeParams()).toEqual({ graphic_defaults: { item: { entity: { template: 'Coin' } } } });
    expect(element.querySelector('#s_item_entity_ok')).toBeNull();
    expect(element.querySelector<HTMLButtonElement>('#s_snake_head_choose')!.disabled).toBe(false);
  });

  it('fills head and body from one of them', async () => {
    setUp();
    await renderLibrary();
    const { fixture, graphics, element } = await renderSection();
    await click(fixture, '#s_elementsToggle');
    await click(fixture, '#s_snake_body_generate');
    const target = service.target()!;
    expect(target).toMatchObject({ kind: 'graphic_snake_body', pair: true });
    target.library!.addGraphics([generated('graphic_snake_head', 'Head'), generated('graphic_snake_body', 'Body')], 'g1');
    target.use!(new Map([['graphic_snake_head', use('Head')], ['graphic_snake_body', use('Body')]]));
    await settle(fixture);
    expect(graphics.getSnakeParams()).toEqual({ graphic_defaults: { snake: { head: { template: 'Head' }, body: { template: 'Body' } } } });
    expect(Array.from(element.querySelectorAll('.graphic-slot-name'), name => name.textContent)).toEqual(['Head', 'Body']);
  });

  it('is offered in wall zones and items, with their types', async () => {
    setUp();
    const { fixture } = await renderSection();
    await click(fixture, '#s_wallsToggle');
    await click(fixture, '#s_zone_add');
    await click(fixture, '#s_zone_0_crash_generate');
    expect(service.target()).toMatchObject({ kind: 'graphic_effect', pair: false });

    const item = TestBed.createComponent(ItemGraphicsComponent);
    const fruit = new FruitData();
    item.componentRef.setInput('fruit', fruit);
    item.componentRef.setInput('key', 'i');
    await settle(item);
    await click(item, '#i_graphic_entity_generate');
    expect(service.target()!.kind).toBe('graphic_item');
    service.target()!.use!(new Map([['graphic_item', use('Coin')]]));
    expect(fruit.getSnakeParams()['graphic']).toEqual({ entity: { template: 'Coin' } });
  });

  it('reaches the section around a map-section template', async () => {
    setUp();
    await renderLibrary();
    const outer = TestBed.inject(SectionContext);
    const inner = new SectionContext();
    inner.outer = outer;
    expect(inner.graphicLibrary()).toBe(outer.ownLibrary());
    expect(outer.ownLibrary()).not.toBeNull();
  });

  describe('Create variant', () => {
    it("starts from a map's graphic and leaves it as it is", async () => {
      setUp();
      const head = generated('graphic_snake_head', 'Dragon head');
      const entry = {
        template_name: 'Dragon head', _editor: { kind: 'graphic_snake_head', description: head.description, parameters: head.parameter_info },
        template_value: head.template, inner_templates: head.inner_templates
      };
      const { fixture, library, element } = await renderLibrary([entry, { template_name: 'Rule', _editor: { kind: 'condition' }, template_value: true }]);
      expect(element.querySelector('#t_1_variant')).toBeNull();
      await click(fixture, '#t_0_variant');
      expect(service.target()!.base).toEqual(head);
      service.target()!.library!.addGraphics([generated('graphic_snake_head', 'Horned head')], 'g1');
      expect(library.definitions[0].getSnakeParams()).toEqual(entry);
      expect(library.definitions.map(definition => definition.name)).toEqual(['Dragon head', 'Rule', 'Horned head']);
    });

    it('keeps the generated colour of a wall as the default of its colour', async () => {
      setUp();
      const wall = generated('graphic_wall', 'Stone');
      const { fixture } = await renderLibrary([{ template_name: 'Stone', _editor: { kind: 'graphic_wall', description: wall.description, parameters: wall.parameter_info }, template_value: wall.template }]);
      await click(fixture, '#t_0_variant');
      expect(service.target()!.base).toEqual(wall);
      expect(JSON.stringify(service.target()!.base)).toContain('{{cell_generated_color}}');
    });

    it('starts from a user template (Variant of a user template)', async () => {
      const head = generated('graphic_snake_head', 'Dragon head');
      setUp([{ provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'd' })), queryParamMap: of(convertToParamMap({})) } }]);
      const fixture = TestBed.createComponent(UserTemplateDetailComponent);
      const http = TestBed.inject(HttpTestingController);
      http.expectOne(`${environment.baseUrl}/user-templates/d`).flush({ _id: 'd', enabled: true, ...head });
      await settle(fixture);
      await click(fixture, '#createVariant');
      expect(service.target()).toEqual({ base: head });
      http.expectNone({ method: 'PATCH' });
    });

    it('is not offered on a public template', async () => {
      const head = generated('graphic_snake_head', 'Dragon head');
      setUp([{ provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'p' })), queryParamMap: of(convertToParamMap({})), snapshot: { paramMap: convertToParamMap({ id: 'p' }) } } }]);
      const fixture = TestBed.createComponent(PublicTemplateDetailComponent);
      TestBed.inject(HttpTestingController).match(`${environment.baseUrl}/public-templates/p`).forEach(request => request.flush({
        _id: 'p', state: 'available', template_name: 'Dragon head', creator_name: 'Ana', template_version: 1, template_type: head.template_type,
        description: '', publication_date: '2026-12-23T00:00:00Z', parameters: [], inner_templates: [], mine: true
      }));
      await settle(fixture);
      expect((fixture.nativeElement as HTMLElement).textContent).toContain('Dragon head');
      expect((fixture.nativeElement as HTMLElement).textContent).not.toMatch(/variant/i);
    });
  });

  describe('My Templates', () => {
    async function render(available: boolean) {
      setUp();
      const fixture = TestBed.createComponent(MyTemplatesComponent);
      const http = TestBed.inject(HttpTestingController);
      http.expectOne(`${environment.baseUrl}/user-templates`).flush([]);
      http.expectOne(quotaUrl).flush({ limit: 10, used: 0, available });
      await settle(fixture);
      return { fixture, http, element: fixture.nativeElement as HTMLElement };
    }

    it('offers it, and lists the new template once accepted (From My Templates)', async () => {
      const { fixture, http, element } = await render(true);
      await click(fixture, '#generateGraphic');
      expect(service.target()!.library).toBeUndefined();
      service.target()!.accepted!();
      http.expectOne(`${environment.baseUrl}/user-templates`).flush([
        { _id: 'a', name: 'Coin', description: '', enabled: true, template_type: 'graphic_item', modification_date: '2026-12-23T00:00:00Z' }]);
      await settle(fixture);
      expect(element.querySelector('.template-row')!.textContent).toContain('Coin');
    });

    it('is disabled, saying why, while it is not available (Switched off)', async () => {
      const { element } = await render(false);
      expect(element.querySelector<HTMLButtonElement>('#generateGraphic')!.disabled).toBe(true);
      expect(element.querySelector('.generation-unavailable')!.textContent).toContain('not available for now');
      expect(element.querySelector<HTMLButtonElement>('#createTemplate')!.disabled).toBe(false);
    });
  });
});
