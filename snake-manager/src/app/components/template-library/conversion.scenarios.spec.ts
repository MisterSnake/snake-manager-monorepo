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

  it('creates the templates, points their uses at them and removes the local ones (Template that uses another one)', async () => {
    const configuration = adventure();
    await open(configuration);
    expect(text('.conversion-chain')).toContain('"safe"');
    name('Golden fruit');
    click('t_0_convertConfirm');
    await tick();

    const request = http.expectOne(`${url}/batch`);
    expect(request.request.body.templates).toEqual([
      { key: 't0', name: 'Golden fruit', template_type: 'fruit_item', template: { x: 1, fail: { user_template: 't1' } } },
      { key: 't1', name: 'safe', template_type: 'fail_strategy_list', template: [{ retry: 1 }] }
    ]);
    request.flush({ ids: { t0: 'u0', t1: 'u1' } });
    await tick();
    http.expectOne(url).flush([]);
    await tick();

    expect(saves).toBe(1);
    expect(applyConversion(configuration, context.takeConversions())).toEqual({
      custom_maps: [{ general: { fruit_list: [{ user_template: 'u0', x: 4 }, { user_template: { template_name: 'u0', score: 2 } }] } }]
    });
  });

  it('refuses a name in use before anything changes (Name already used)', async () => {
    await open(adventure(), [userTemplate('a', 'Golden fruit')]);
    name('golden FRUIT');

    expect(text('.conversion-error')).toContain('already have a template named');
    expect(confirmButton().disabled).toBe(true);
    http.verify();
  });

  it('refuses when a used template cannot be converted, naming it (Blocked conversion)', async () => {
    await open(adventure({ template: 'safe' }, 'condition'));

    expect(text('.conversion-error')).toContain('"safe"');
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
    expect(http.expectOne(`${url}/batch`).request.body.templates.length).toBe(1);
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
