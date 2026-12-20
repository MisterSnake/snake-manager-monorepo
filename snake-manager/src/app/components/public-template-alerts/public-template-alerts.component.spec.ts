import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { testImports, testProviders } from '../../../testing/test-setup';
import { environment } from '../../../environments/environment';
import { eEmitEvent } from '../../enums/eEmitEvent';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { PublicTemplate } from '../../models/publicTemplate';
import { EventBusService } from '../../services/event-bus.service';
import { PublicTemplateService } from '../../services/public-template.service';
import { AdventureContext, PublicReplacement, applyReplacements } from '../../variables/adventure-context';
import { SectionContext } from '../section-parameters/section-context';
import { PublicTemplateAlertsComponent } from './public-template-alerts.component';

const url = `${environment.baseUrl}/public-templates`;
const version = (id: string, number: number, state: PublicTemplate['state']): PublicTemplate => ({
  _id: id, template_name: 'Awesome Template', description: '', template_type: 'fruit_item', template_version: number,
  creator_name: 'Ana', publication_date: '2026-12-20T00:00:00Z', state, parameters: [], mine: false
});

describe('PublicTemplateAlertsComponent (spec: template-references)', () => {
  function render(id: string) {
    TestBed.configureTestingModule({
      imports: [PublicTemplateAlertsComponent, ...testImports],
      providers: [...testProviders, AdventureContext, SectionContext,
        { provide: EngineLoaderService, useValue: { loadConfigurationTools: () => Promise.resolve(null) } }]
    });
    const service = TestBed.inject(PublicTemplateService);
    const http = TestBed.inject(HttpTestingController);
    const loaded = service.ensure([id]);
    const request = http.expectOne(`${url}/${id}`);
    const fixture = TestBed.createComponent(PublicTemplateAlertsComponent);
    fixture.componentRef.setInput('ids', new Set([id]));
    fixture.componentRef.setInput('mapIndex', 0);
    return { fixture, element: fixture.nativeElement as HTMLElement, http, request, loaded };
  }

  it('offers the other versions of a disabled template and points the map at the chosen one (Looking for an update)', async () => {
    const { fixture, element, http, request, loaded } = render('v1');
    request.flush(version('v1', 1, 'disabled'));
    await loaded;
    fixture.detectChanges();
    expect(element.querySelector('.disabled-public-template')!.textContent).toContain('no longer enabled');
    // the warning comes before any news of a newer version
    expect(element.querySelector('.newer-version')).toBeNull();

    element.querySelector<HTMLButtonElement>('.look-for-update')!.click();
    http.expectOne(`${url}/v1/alternatives`).flush([version('v2', 2, 'available')]);
    fixture.detectChanges();
    let saves = 0;
    const asked: PublicReplacement[] = [];
    TestBed.inject(EventBusService).on(eEmitEvent.updateJson, () => saves++);
    TestBed.inject(EventBusService).on(eEmitEvent.replacePublicTemplate, replacement => asked.push(replacement));
    const use = element.querySelector<HTMLButtonElement>('.use-version')!;
    expect(use.textContent).toContain('Awesome Template v2');
    use.click();
    // nothing is saved until the user saves
    expect(saves).toBe(0);
    const replacements = asked;
    expect(replacements).toEqual([{ mapIndex: 0, from: 'v1', to: 'v2' }]);
    const list = (id: string) => ({ fruit_list: [{ public_template: id }, { public_template: { template_name: id, n: 1 } }] });
    expect(applyReplacements({ custom_maps: [{ general: list('v1'), mobile: list('v1') }, { general: list('v1') }] }, replacements))
      .toEqual({ custom_maps: [{ general: list('v2'), mobile: list('v2') }, { general: list('v1') }] });
  });

  it('tells that an enabled template has a newer version, and lets the map take it', async () => {
    const { fixture, element, http, request, loaded } = render('v1');
    request.flush(version('v1', 1, 'available'));
    await loaded;
    fixture.detectChanges();
    http.expectOne(`${url}/v1/alternatives`).flush([version('v3', 3, 'available'), version('v2', 2, 'available')]);
    fixture.detectChanges();
    const message = element.querySelector('.newer-version')!.textContent!.replace(/\s+/g, ' ');
    expect(message).toContain('A new version of "Awesome Template v1');
    expect(element.querySelector('.disabled-public-template')).toBeNull();

    const asked: PublicReplacement[] = [];
    TestBed.inject(EventBusService).on(eEmitEvent.replacePublicTemplate, replacement => asked.push(replacement));
    element.querySelector<HTMLButtonElement>('.use-newer')!.click();
    expect(asked).toEqual([{ mapIndex: 0, from: 'v1', to: 'v3' }]);
  });

  it('says nothing about an enabled template that is the latest', async () => {
    const { fixture, element, http, request, loaded } = render('v2');
    request.flush(version('v2', 2, 'available'));
    await loaded;
    fixture.detectChanges();
    http.expectOne(`${url}/v2/alternatives`).flush([version('v1', 1, 'available')]);
    fixture.detectChanges();
    expect(element.textContent!.trim()).toBe('');
  });

  it('puts the warnings above the messages', async () => {
    const { fixture, element, http, request, loaded } = render('v1');
    request.flush(version('v1', 1, 'available'));
    await loaded;
    const other = TestBed.inject(PublicTemplateService);
    other.keep(version('off', 1, 'disabled'));
    fixture.componentRef.setInput('ids', new Set(['v1', 'off']));
    fixture.detectChanges();
    http.expectOne(`${url}/v1/alternatives`).flush([version('v2', 2, 'available')]);
    fixture.detectChanges();
    expect(Array.from(element.querySelectorAll('.alert'), alert => alert.classList.contains('alert-warning'))).toEqual([true, false]);
  });

  it('says that a removed template makes the map invalid (Opening a map with a removed template)', async () => {
    const { fixture, element, request, loaded } = render('v1');
    request.flush({ message: 'removed', template_name: 'Awesome Template', creator_name: 'Ana', template_version: 1 },
      { status: 410, statusText: 'Gone' });
    await loaded;
    fixture.detectChanges();
    const alert = element.querySelector('.removed-template')!.textContent!.replace(/\s+/g, ' ');
    expect(alert).toContain('"Awesome Template v1" was removed');
    expect(alert).toContain('This map is invalid');
  });
});
