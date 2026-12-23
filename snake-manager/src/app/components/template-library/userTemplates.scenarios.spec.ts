import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { testImports, testProviders } from '../../../testing/test-setup';
import { environment } from '../../../environments/environment';
import { ConfigurationTools, EngineLoaderService } from '../../engine/engine-loader.service';
import { ConfiguracionResuelta, OpcionesResolucion } from '../../engine/snake-engine';
import { SchemaValidator } from '../../engine/schema-validator';
import schema from '../../engine/snake-engine.schema.json';
import { FruitData } from '../../models/FruitData';
import { UserTemplate } from '../../models/userTemplate';
import { UserTemplateService } from '../../services/user-template.service';
import { AdventureContext } from '../../variables/adventure-context';
import { userTemplateOptions } from '../../variables/template-registry';
import { asRecord } from '../../utils';
import { FruitListDetailComponent } from '../fruit-list-detail/fruit-list-detail.component';
import { SectionContext } from '../section-parameters/section-context';
import { TemplatePreviewComponent } from '../template-preview/template-preview.component';
import { TemplateLibraryComponent } from './template-library.component';
import { TemplateLibrary } from '../../models/templateLibrary';

function userTemplate(id: string, name: string, extra: Partial<UserTemplate> = {}): UserTemplate {
  return {
    _id: id, name, description: '', enabled: true, template_type: 'fruit_item', template: { x: 3 },
    creation_date: '2026-12-19', modification_date: '2026-12-19', ...extra
  };
}

/** Resolves a use of `__ut_<id>` with that definition's body, like the engine does with a local template. */
const tools: ConfigurationTools = {
  validator: new SchemaValidator(schema),
  resolve: (configuration: unknown, options: OpcionesResolucion = {}): ConfiguracionResuelta => {
    const root = asRecord(configuration);
    const definitions = (asRecord(asRecord(root['general_configurations'])['general'])['define_templates'] ?? []) as
      { template_name: string; template_value: object }[];
    const apply = (value: unknown): unknown => {
      if (Array.isArray(value)) {
        return value.map(apply);
      }
      const { template, ...rest } = asRecord(value);
      const body = definitions.find(d => d.template_name === template)?.template_value;
      return body === undefined ? value : { ...body, ...rest };
    };
    const map = asRecord((root['custom_maps'] as unknown[] | undefined)?.[(options.mapa ?? 1) - 1]);
    const preview = asRecord(map['general'])['_editor_preview'];
    return { general_configurations: {}, custom_map: { general: { _editor_preview: apply(preview) } } };
  }
};

/** What the API's expansion does with `{user_template: id}`. */
function expanded(configuration: object, bodies: Record<string, object>): object {
  const text = JSON.stringify(configuration).replace(/"user_template":"(\w+)"/g, '"template":"__ut_$1"');
  return {
    ...JSON.parse(text) as object,
    general_configurations: { general: { define_templates: Object.entries(bodies)
      .map(([id, body]) => ({ template_name: `__ut_${id}`, template_value: body })) } }
  };
}

let el: HTMLElement;

function setup() {
  TestBed.configureTestingModule({
    imports: [...testImports],
    providers: [...testProviders, AdventureContext, SectionContext,
      { provide: EngineLoaderService, useValue: { loadGraphicsTools: () => Promise.resolve(null), loadConfigurationTools: () => Promise.resolve(tools) } }]
  });
  const context = TestBed.inject(SectionContext);
  context.place.set({ mapIndex: 0, device: 'general' });
  const adventure = TestBed.inject(AdventureContext);
  adventure.adventureId = 'a1';
  return { context, adventure, http: TestBed.inject(HttpTestingController) };
}

function createDetail(fruit: FruitData) {
  const fixture = TestBed.createComponent(FruitListDetailComponent);
  el = fixture.nativeElement;
  fixture.componentRef.setInput('fruit', fruit);
  fixture.detectChanges();
  return fixture;
}

async function settle(fixture: ComponentFixture<unknown>) {
  await new Promise(resolve => setTimeout(resolve));
  fixture.detectChanges();
}

const expandUrl = `${environment.baseUrl}/adventures/a1/expand`;

describe('User template pickers (spec: template-references)', () => {
  const library = [
    userTemplate('u1', 'Golden'),
    userTemplate('u2', 'Safe', { template_type: 'fail_strategy_list', template: [{ retry: 1 }] }),
    userTemplate('u3', 'Old', { enabled: false })
  ];

  it('offers library templates of the matching type next to local ones (Picker offers library templates by type)', () => {
    const { context } = setup();
    context.templateOptions.set([
      { name: 'local', kind: 'fruit_item', parameters: [], perDevice: false },
      ...userTemplateOptions(library, new Set())
    ]);
    const fruit = new FruitData();
    const fixture = createDetail(fruit);

    const select = el.querySelector<HTMLSelectElement>(`#item_${fruit.id}_baseNew`)!;
    expect(Array.from(select.options, o => o.textContent!.trim())).toEqual(['None', 'local', 'Golden']);
    expect(Array.from(select.querySelectorAll('optgroup'), group => group.label)).toEqual(['Adventure templates', 'My templates']);

    select.value = 'user:u1';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(fruit.getSnakeParams()).toEqual({ user_template: 'u1' });
  });

  it('offers a disabled template only to a section that uses it (Picker in another map)', () => {
    const { adventure } = setup();
    adventure.update({ custom_maps: [{ _editor: { id: 'A' } }, { _editor: { id: 'B' } }] });
    adventure.setStored({ custom_maps: [
      { _editor: { id: 'B' } },
      { _editor: { id: 'A' }, template_dependency_list: [{ kind: 'user', id: 'u3', name: 'Old' }] }
    ] });
    const offered = (mapIndex: number) => userTemplateOptions(library, adventure.storedDependencies(mapIndex)).map(o => o.label);

    expect(offered(0)).toContain('Old');
    expect(offered(1)).not.toContain('Old');
  });

  it('says a template that is not in the library is missing', () => {
    setup();
    const fruit = new FruitData();
    fruit.loadConfiguration({ user_template: 'gone' });
    createDetail(fruit);

    expect(el.querySelector('.template-missing')?.textContent).toContain('Missing template');
  });

  it('loads the library once, with the bodies', async () => {
    const { http } = setup();
    const service = TestBed.inject(UserTemplateService);
    const loads = [service.ensureLoaded(), service.ensureLoaded()];
    http.expectOne(`${environment.baseUrl}/user-templates`).flush([{ _id: 'u1' }]);
    await new Promise(resolve => setTimeout(resolve));
    http.expectOne(`${environment.baseUrl}/user-templates?ids=u1`).flush([library[0]]);
    await Promise.all(loads);

    expect(service.templates()).toEqual([library[0]]);
    http.verify();
  });
});

describe('Expanded configuration in the editor (spec: template-references)', () => {
  const stored = { custom_maps: [{ _editor: { id: 'A' } }] };

  it('previews a new use with the template the API expands', async () => {
    const { adventure, http } = setup();
    adventure.update(stored);
    const fixture = TestBed.createComponent(TemplatePreviewComponent);
    fixture.componentRef.setInput('value', { user_template: 'u1' });
    fixture.componentRef.setInput('kind', 'fruit_item');
    fixture.detectChanges();
    await settle(fixture);

    const request = http.expectOne(expandUrl);
    expect(request.request.body.configuration._editor_value).toEqual({ user_template: 'u1' });
    request.flush({ configuration: expanded(request.request.body.configuration as object, { u1: { x: 3 } }) });
    await settle(fixture);

    expect((fixture.nativeElement as HTMLElement).querySelector('.preview-value')?.textContent).toContain('x 3');
  });

  it('warns once when the expansion fails, and shows no preview', async () => {
    const { adventure, http } = setup();
    const uses = { custom_maps: [{ general: { fruit_list: [{ user_template: 'u1' }] } }] };
    for (let attempt = 0; attempt < 2; attempt++) {
      const refreshed = adventure.refresh(uses);
      http.expectOne(expandUrl).flush({ message: 'The user template "u1" does not exist' }, { status: 422, statusText: 'Unprocessable' });
      await refreshed;
    }
    const fixture = TestBed.createComponent(TemplatePreviewComponent);
    fixture.componentRef.setInput('value', { template: 'x' });
    fixture.detectChanges();
    await settle(fixture);

    expect(adventure.expanded()).toBeNull();
    expect(document.querySelectorAll('.toast-warning').length).toBe(1);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('not available');
  });

  it('lists a variable used only inside a user template', async () => {
    const { adventure, http } = setup();
    const uses = { custom_maps: [{ general: { fruit_list: [{ user_template: 'u1' }] } }] };
    const refreshed = adventure.refresh(uses);
    http.expectOne(expandUrl).flush({ configuration: expanded(uses, {
      u1: { conditions: { verify_range: { value: { global_condition_name: 'hidden' }, min: 1 } } }
    }) });
    await refreshed;

    expect(adventure.registry().forMap(0).map(v => v.name)).toContain('hidden');
  });
});

describe('Reserved local names (spec: template-references)', () => {
  it('marks a reserved name and does not save it (Author types a reserved name)', () => {
    setup();
    const library = TemplateLibrary.from([]);
    const fixture = TestBed.createComponent(TemplateLibraryComponent);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('library', library);
    fixture.componentRef.setInput('key', 't');
    fixture.detectChanges();
    el.querySelector<HTMLInputElement>('#t_newName')!.value = '__ut_gold';
    el.querySelector<HTMLButtonElement>('#t_add')!.click();
    fixture.detectChanges();

    expect(el.querySelector('.name-reserved')?.textContent).toContain('reserved');
    expect(library.getSnakeParams()).toBeNull();
  });
});
