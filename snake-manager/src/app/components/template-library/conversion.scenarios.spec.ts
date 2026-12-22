import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { testImports, testProviders } from '../../../testing/test-setup';
import { environment } from '../../../environments/environment';
import { eEmitEvent } from '../../enums/eEmitEvent';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { TemplateLibrary } from '../../models/templateLibrary';
import { UserTemplate } from '../../models/userTemplate';
import { EventBusService } from '../../services/event-bus.service';
import { AdventureContext } from '../../variables/adventure-context';
import { applyConversion, planConversion } from '../../variables/template-conversion';
import { SectionContext } from '../section-parameters/section-context';
import { TemplateLibraryComponent } from './template-library.component';

const url = `${environment.baseUrl}/user-templates`;

function userTemplate(id: string, name: string, enabled = true): UserTemplate {
  return { _id: id, name, description: '', enabled, template_type: 'fail_strategy_list', template: [], creation_date: '', modification_date: '' };
}

const definition = (name: string, kind: string, value: unknown) => ({ template_name: name, _editor: { kind }, template_value: value });

/** A map whose "gold" item template is used by two items and itself uses the list "safe". */
function adventure(fail: unknown = { template: 'safe' }, safeKind = 'fail_strategy_list') {
  return {
    custom_maps: [{
      general: {
        define_templates: [definition('gold', 'fruit_item', { x: 1, fail }), definition('safe', safeKind, [{ retry: 1 }])],
        fruit_list: [{ template: 'gold', x: 4 }, { template: { template_name: 'gold', score: 2 } }]
      }
    }]
  };
}

const root = { name: 'gold', mapIndex: 0, device: 'general' as const };

describe('Converting a local template (spec: user-templates)', () => {
  let fixture: ComponentFixture<TemplateLibraryComponent>;
  let element: HTMLElement;
  let http: HttpTestingController;
  let context: AdventureContext;
  let saves: number;

  async function open(configuration: ReturnType<typeof adventure>, library: UserTemplate[] = []) {
    TestBed.configureTestingModule({
      imports: [...testImports],
      providers: [...testProviders, AdventureContext, SectionContext,
        { provide: EngineLoaderService, useValue: { loadConfigurationTools: () => Promise.resolve(null) } }]
    });
    context = TestBed.inject(AdventureContext);
    context.update(configuration);
    TestBed.inject(SectionContext).place.set({ mapIndex: 0, device: 'general' });
    saves = 0;
    TestBed.inject(EventBusService).on(eEmitEvent.updateJson, () => saves++);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TemplateLibraryComponent);
    element = fixture.nativeElement;
    fixture.componentRef.setInput('library', TemplateLibrary.from(configuration.custom_maps[0].general.define_templates));
    fixture.componentRef.setInput('key', 't');
    fixture.detectChanges();
    click('t_0_convert');
    http.expectOne(url).flush(library);
    if (library.length > 0) {
      await tick();
      http.expectOne(`${url}?ids=${library.map(t => t._id).join(',')}`).flush(library);
    }
    await tick();
  }

  async function tick() {
    await new Promise(resolve => setTimeout(resolve));
    fixture.detectChanges();
  }

  function click(id: string) {
    element.querySelector<HTMLButtonElement>('#' + id)!.click();
    fixture.detectChanges();
  }

  function name(value: string) {
    const input = element.querySelector<HTMLInputElement>('#t_0_convertName')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  const text = (selector: string) => element.querySelector(selector)?.textContent?.replace(/\s+/g, ' ') ?? '';
  const confirmButton = () => element.querySelector<HTMLButtonElement>('#t_0_convertConfirm')!;

  it('creates one user template holding what it uses, points the uses at it and keeps the others (Template that uses another one)', async () => {
    const configuration = adventure();
    await open(configuration);
    expect(text('.conversion-chain')).toContain('"safe"');
    name('Golden fruit');
    click('t_0_convertConfirm');
    await tick();

    const request = http.expectOne({ method: 'POST', url });
    expect(request.request.body).toEqual({
      name: 'Golden fruit', description: '', template_type: 'fruit_item',
      template: { x: 1, fail: { inner_template: 'safe' } },
      inner_templates: [{ template_name: 'safe', _editor: { kind: 'fail_strategy_list' }, template_value: [{ retry: 1 }] }]
    });
    request.flush({ ...userTemplate('u0', 'Golden fruit'), template_type: 'fruit_item' });
    await tick();
    http.expectOne({ method: 'GET', url }).flush([]);
    await tick();

    expect(saves).toBe(1);
    expect(applyConversion(configuration, context.takeConversions())).toEqual({
      custom_maps: [{ general: {
        define_templates: [definition('safe', 'fail_strategy_list', [{ retry: 1 }])],
        fruit_list: [{ user_template: 'u0', x: 4 }, { user_template: { template_name: 'u0', score: 2 } }]
      } }]
    });
  });

  it('lists what is brought along and the renames before confirming (Inner templates of the templates brought along, Summary before confirming)', async () => {
    const configuration = adventure();
    const [gold, safe] = configuration.custom_maps[0].general.define_templates as Record<string, unknown>[];
    gold['inner_templates'] = [definition('edge', 'condition', true)];
    safe['inner_templates'] = [definition('edge', 'condition', false)];
    safe['template_value'] = [{ retry: 1, conditions: { inner_template: 'edge' } }];
    await open(configuration);

    expect(text('.conversion-renames')).toContain('"edge" of "safe" becomes "safe__edge"');
    click('t_0_convertConfirm');
    await tick();
    const request = http.expectOne({ method: 'POST', url });
    expect(request.request.body.inner_templates.map((entry: { template_name: string }) => entry.template_name)).toEqual(['edge', 'safe', 'safe__edge']);
    expect(request.request.body.inner_templates[1].template_value).toEqual([{ retry: 1, conditions: { inner_template: 'safe__edge' } }]);
  });

  it('brings along a template of another type (Template of another type brought along)', async () => {
    await open(adventure({ template: 'safe' }, 'condition'));
    expect(element.querySelector('.conversion-error')).toBeNull();
    expect(text('.conversion-chain')).toContain('"safe"');
    expect(confirmButton().disabled).toBe(false);
  });
  it('refuses a name in use before anything changes (Name already used)', async () => {
    await open(adventure(), [userTemplate('a', 'Golden fruit')]);
    name('golden FRUIT');

    expect(text('.conversion-error')).toContain('already have a template named');
    expect(confirmButton().disabled).toBe(true);
    http.verify();
  });

  it('refuses a cycle, naming it, and changes nothing (Blocked conversion)', async () => {
    const configuration = adventure();
    (configuration.custom_maps[0].general.define_templates[1] as Record<string, unknown>)['template_value'] = { t_complement: [{ template: 'gold' }] };
    await open(configuration);

    expect(text('.conversion-error')).toContain('"gold" → "safe" → "gold"');
    expect(confirmButton().disabled).toBe(true);
    http.verify();
  });
  it('offers to enable a disabled user template it uses (Enabling during conversion)', async () => {
    await open(adventure({ user_template: 'off' }), [userTemplate('off', 'Old', false)]);
    expect(text('.conversion-disabled')).toContain('"Old"');
    expect(confirmButton().textContent).toContain('Enable and convert');
    click('t_0_convertConfirm');

    const enable = http.expectOne(`${url}/off`);
    expect(enable.request.body).toEqual({ enabled: true });
    enable.flush(userTemplate('off', 'Old'));
    await tick();
    expect(http.expectOne({ method: 'POST', url }).request.body.template).toEqual({ x: 1, fail: { user_template: 'off' } });
  });

  it('changes nothing when cancelled', async () => {
    await open(adventure());
    click('t_0_convertCancel');

    expect(element.querySelector('.conversion')).toBeNull();
    expect(saves).toBe(0);
    http.verify();
  });

  it('is not offered for another type (Unsupported type)', () => {
    TestBed.configureTestingModule({ imports: [...testImports], providers: [...testProviders, AdventureContext, SectionContext] });
    fixture = TestBed.createComponent(TemplateLibraryComponent);
    element = fixture.nativeElement;
    fixture.componentRef.setInput('library', TemplateLibrary.from([definition('c', 'condition', true)]));
    fixture.componentRef.setInput('key', 't');
    fixture.detectChanges();

    expect(element.querySelector('#t_0_convert')).toBeNull();
  });
});

describe('planConversion', () => {
  it('rewrites a global template\'s uses in every map that sees it, not in one that shadows it', () => {
    const configuration = {
      general_configurations: { general: { define_templates: definition('g', 'fail_strategy_list', []) } },
      custom_maps: [
        { general: { default_strategy_item_fail: { template: 'g' } } },
        { general: { define_templates: definition('g', 'fail_strategy_list', [1]), default_strategy_item_fail: { template: 'g' } } }
      ]
    };
    expect(applyConversion(configuration, [{ name: 'g', mapIndex: null, device: 'general', id: 'u' }])).toEqual({
      general_configurations: { general: {} },
      custom_maps: [{ general: { default_strategy_item_fail: { user_template: 'u' } } }, configuration.custom_maps[1]]
    });
  });

  it('refuses a name that means another template per device', () => {
    const configuration = {
      custom_maps: [{
        desktop: { define_templates: definition('gold', 'fruit_item', {}) },
        mobile: { define_templates: definition('gold', 'fruit_item', { x: 1 }) },
        general: { fruit_list: [{ template: 'gold' }] }
      }]
    };
    expect(planConversion(configuration, { name: 'gold', mapIndex: 0, device: 'desktop' }, 'Gold', []).error).toContain('device');
    expect(planConversion(adventure(), root, 'Gold', []).error).toBeNull();
  });
});
