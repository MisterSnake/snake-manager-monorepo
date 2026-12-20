import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ToastrService } from 'ngx-toastr';
import { of } from 'rxjs';
import { testImports, testProviders } from '../../../testing/test-setup';
import { environment } from '../../../environments/environment';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { PublicTemplate } from '../../models/publicTemplate';
import { UserTemplate } from '../../models/userTemplate';
import { AuthService } from '../../services/auth.service';
import { PublishTemplateComponent, Replacement } from './publish-template.component';

const api = environment.baseUrl;
const userTemplate = (more: Partial<UserTemplate> = {}): UserTemplate => ({
  _id: 't1', name: 'Golden fruit', description: '', enabled: true, template_type: 'fruit_item',
  template: { x: 1 }, template_hash: 'h1', public_name: '', creation_date: '', modification_date: '', ...more
});
const version = (number: number, state: PublicTemplate['state'] = 'available'): PublicTemplate => ({
  _id: `p${number}`, template_name: 'Golden fruit', description: '', template_type: 'fruit_item', template_version: number,
  creator_name: 'Ana', publication_date: '2026-12-20T00:00:00Z', state, parameters: [], mine: true, user_template_id: 't1'
});

describe('PublishTemplateComponent (spec: public-templates, creator-profile)', () => {
  let fixture: ComponentFixture<PublishTemplateComponent>;
  let element: HTMLElement;
  let http: HttpTestingController;
  let published: UserTemplate[];
  let replaced: Replacement[];
  let toasts: string[];

  async function render(template = userTemplate(), versions: PublicTemplate[] = [], dirty = false, unchanged = false) {
    toasts = [];
    const toast = (text: string) => toasts.push(text);
    TestBed.configureTestingModule({
      imports: [PublishTemplateComponent, ...testImports],
      providers: [
        ...testProviders,
        { provide: EngineLoaderService, useValue: { loadConfigurationTools: () => Promise.resolve(null) } },
        { provide: AuthService, useValue: { user$: of({ name: 'Ana Account' }), isAuthenticated$: of(true) } },
        { provide: ToastrService, useValue: { info: toast, error: toast, warning: toast, success: toast } }
      ]
    });
    fixture = TestBed.createComponent(PublishTemplateComponent);
    fixture.componentRef.setInput('template', template);
    fixture.componentRef.setInput('dirty', dirty);
    published = [];
    replaced = [];
    fixture.componentInstance.published.subscribe(value => published.push(value));
    fixture.componentInstance.replaced.subscribe(value => replaced.push(value));
    element = fixture.nativeElement;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(`${api}/user-templates/t1/versions`).flush(versions);
    fixture.detectChanges();
    if (template.public_name !== '') {
      await settle();
      await answer('/user-templates/t1/publish-check', { published: unchanged });
    }
  }

  /** Lets the flow reach its next request or step. */
  async function settle() {
    await new Promise(resolve => setTimeout(resolve));
    fixture.detectChanges();
  }

  const find = <T extends HTMLElement>(selector: string) => element.querySelector<T>(selector)!;
  const click = async (selector: string) => {
    find<HTMLButtonElement>(selector).click();
    await settle();
  };
  const answer = async (url: string, body: object, options?: { status: number; statusText: string }): Promise<TestRequest> => {
    const request = http.expectOne(`${api}${url}`);
    request.flush(body, options);
    await settle();
    return request;
  };
  const refused = { status: 409, statusText: 'Conflict' };

  /** Answers the reload of the saved template, and gives the publication request. */
  async function publication(template: UserTemplate): Promise<TestRequest> {
    await answer('/user-templates/t1', template);
    return http.expectOne(`${api}/user-templates/t1/publish`);
  }

  it('cannot publish while there are unsaved changes, and says so (Unsaved changes)', async () => {
    await render(userTemplate(), [], true);
    expect(find<HTMLButtonElement>('#publishTemplate').disabled).toBe(true);
    expect(find('.unsaved').textContent).toContain('Save your changes');
    await click('#publishTemplate');
    expect(element.querySelector('.publish-dialog')).toBeNull();
    http.verify();
  });

  it('refuses a disabled template (Disabled template)', async () => {
    await render(userTemplate({ enabled: false }));
    await click('#publishTemplate');
    expect(toasts.join()).toMatch(/disabled/);
    http.verify();
  });

  it('asks for the creator name, suggested from the account, then the public name (First publication ever)', async () => {
    await render();
    await click('#publishTemplate');
    await answer('/creator-profile/me', { creator_name: null });
    expect(find<HTMLInputElement>('#creatorName').value).toBe('Ana Account');

    find<HTMLInputElement>('#creatorName').value = 'SnakeMaster';
    await click('#chooseCreatorName');
    const profile = await answer('/creator-profile', { creator_name: 'SnakeMaster' });
    expect(profile.request.body).toEqual({ creator_name: 'SnakeMaster' });

    expect(find<HTMLInputElement>('#publicName').value).toBe('Golden fruit');
    await click('#choosePublicName');
    const request = await publication(userTemplate());
    expect(request.request.body).toEqual({ body: { x: 1 }, source_hash: 'h1', public_name: 'Golden fruit' });
    const updated = userTemplate({ public_name: 'Golden fruit' });
    request.flush({ public_template: version(1), user_template: updated });
    await settle();
    await answer('/user-templates/t1/versions', [version(1)]);
    expect(published).toEqual([updated]);
    expect(element.querySelector('.publish-dialog')).toBeNull();
    expect(element.querySelectorAll('.version-row').length).toBe(1);
  });

  it('keeps asking for another creator name while it is taken (Name taken)', async () => {
    await render();
    await click('#publishTemplate');
    await answer('/creator-profile/me', { creator_name: null });
    await click('#chooseCreatorName');
    await answer('/creator-profile', { message: 'The creator name "Ana Account" is already taken' }, refused);
    expect(find('.publish-message').textContent).toContain('already taken');
    expect(element.querySelector('#creatorName')).not.toBeNull();
  });

  it('asks for neither name on a later publication, and disables the earlier versions on request (Later publications, Disabling earlier versions)', async () => {
    const template = userTemplate({ public_name: 'Golden fruit' });
    await render(template, [version(2), version(1)]);
    await click('#publishTemplate');
    await answer('/creator-profile/me', { creator_name: 'SnakeMaster' });
    expect(element.querySelector('#creatorName')).toBeNull();
    expect(element.querySelector('#publicName')).toBeNull();
    const request = await publication(template);
    expect(request.request.body).toEqual({ body: { x: 1 }, source_hash: 'h1' });
    request.flush({ public_template: version(3), user_template: template });
    await settle();
    await answer('/user-templates/t1/versions', [version(3), version(2), version(1)]);

    await click('#disableEarlier');
    for (const number of [2, 1]) {
      const disabled = await answer(`/public-templates/p${number}/state`, version(number, 'disabled'));
      expect(disabled.request.body).toEqual({ state: 'disabled' });
    }
    expect(element.querySelector('#enableVersion2')).not.toBeNull();
    expect(element.querySelector('#disableVersion3')).not.toBeNull();
  });

  it('offers the other versions of a disabled dependency, latest first (Disabled dependency with a newer version)', async () => {
    const template = userTemplate({ public_name: 'Gold', template: { fail: { public_template: 'safe1' } } });
    await render(template);
    await click('#publishTemplate');
    await answer('/creator-profile/me', { creator_name: 'Ana' });
    (await publication(template)).flush({
      message: 'The public template "Safe strategy" is disabled', code: 'dependency_disabled', id: 'safe1',
      alternatives: [{ id: 'safe3', name: 'Safe strategy', version: 3 }, { id: 'safe2', name: 'Safe strategy', version: 2 }]
    }, refused);
    await settle();

    const choices = Array.from(element.querySelectorAll('.replacement'), b => b.textContent!.trim());
    expect(choices).toEqual(['Safe strategy v3', 'Safe strategy v2']);
    await click('.replacement');
    expect(replaced).toEqual([{ from: 'safe1', to: 'safe3' }]);
    expect(published).toEqual([]);
  });

  it('says why when there is nothing new to publish (Nothing new to publish)', async () => {
    const template = userTemplate({ public_name: 'Gold' });
    await render(template);
    await click('#publishTemplate');
    await answer('/creator-profile/me', { creator_name: 'Ana' });
    (await publication(template)).flush({ message: 'This version is already published' }, refused);
    await settle();
    expect(toasts).toContain('This version is already published');
    expect(element.querySelector('.publish-dialog')).toBeNull();
  });

  it('does not offer publishing while nothing changed since the last version (Nothing new to publish)', async () => {
    await render(userTemplate({ public_name: 'Gold' }), [version(1, 'disabled')], false, true);
    expect(find<HTMLButtonElement>('#publishTemplate').disabled).toBe(true);
    expect(find('.unchanged').textContent).toContain('No changes since');

    // with unsaved changes, saving is what is missing
    fixture.componentRef.setInput('dirty', true);
    fixture.detectChanges();
    expect(find<HTMLButtonElement>('#publishTemplate').disabled).toBe(true);
    expect(element.querySelector('.unchanged')).toBeNull();
  });

  it('lists a disabled version with an action to make it available again (Re-enabling a hidden version)', async () => {
    await render(userTemplate({ public_name: 'Gold' }), [version(2), version(1, 'disabled')]);
    expect(find('.publishing').textContent).toContain('Disabled');
    await click('#enableVersion1');
    const request = await answer('/public-templates/p1/state', version(1));
    expect(request.request.body).toEqual({ state: 'available' });
    expect(element.querySelector('#disableVersion1')).not.toBeNull();
  });
});
