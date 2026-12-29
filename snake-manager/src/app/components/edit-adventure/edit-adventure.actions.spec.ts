import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { testImports, testProviders } from '../../../testing/test-setup';
import { EditAdventureComponent } from './edit-adventure.component';
import { AdventureService } from 'src/app/services/adventure.service';
import { EngineLoaderService } from 'src/app/engine/engine-loader.service';
import { GamePlayerService } from 'src/app/services/game-player.service';
import { MapTestDialogComponent } from '../map-test-dialog/map-test-dialog.component';
import { AdventureContext } from 'src/app/variables/adventure-context';
import { asRecord } from 'src/app/utils';

/** The whole editor with its real children: what is unsaved, the action bars, Test and changing map. */
describe('Unsaved sections of the adventure editor (spec: adventure-editor, map-test)', () => {
  let fixture: ComponentFixture<EditAdventureComponent>;
  let element: HTMLElement;
  let updateAdventure: ReturnType<typeof vi.fn<(...args: unknown[]) => Observable<unknown>>>;

  const configuration = {
    general_configurations: { general: { game_speed: 10 } },
    custom_maps: [
      { _editor: { id: 'a' }, name: 'a', general: { game_speed: 11 } },
      { _editor: { id: 'b' }, name: 'b' }
    ]
  };

  async function settle() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    updateAdventure = vi.fn<(...args: unknown[]) => Observable<unknown>>().mockReturnValue(of({}));
    TestBed.configureTestingModule({
      imports: [EditAdventureComponent, ...testImports],
      providers: [
        ...testProviders,
        { provide: EngineLoaderService, useValue: { loadConfigurationTools: () => Promise.resolve(null), loadGraphicsTools: () => Promise.resolve(null), load: () => Promise.resolve(null), warnIfUnsupported: () => Promise.resolve() } },
        { provide: AdventureService, useValue: { getStoredAdventure: () => of({ _id: 'abc', name: 'A', description: '', ready: true, configuration: structuredClone(configuration) }), updateAdventure: (...args: unknown[]) => updateAdventure(...args) } },
        { provide: GamePlayerService, useValue: { play: vi.fn(), testWarnings: () => [] } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'abc' })), snapshot: {} } },
      ]
    });
    fixture = TestBed.createComponent(EditAdventureComponent);
    element = fixture.nativeElement;
    await settle();
  });

  const all = <T extends HTMLElement>(selector: string, within: ParentNode = element) => Array.from(within.querySelectorAll<T>(selector));
  async function click(target: string | HTMLElement) {
    const found = typeof target === 'string' ? element.querySelector<HTMLElement>(target) : target;
    expect(found, String(target)).not.toBeNull();
    found!.click();
    await settle();
  }
  const rows = () => all('app-map-list-element li');
  const mapTab = (title: string) => click(all('app-map-editor > .tab > .tablinks').find(tab => tab.textContent?.trim() === title)!);
  const globalHost = (index = 0) => all('app-edit-adventure-parameters')[index];
  /** The host of the map tab on screen. */
  const mapHost = () => element.querySelector<HTMLElement>('app-map-editor .tabcontent:not(.disabled) app-edit-map-parameters')!;
  const save = (host: HTMLElement) => host.querySelector<HTMLButtonElement>('.save-section');
  const cancel = (host: HTMLElement) => host.querySelector<HTMLButtonElement>('.cancel-section');
  const test = (host: HTMLElement) => host.querySelector<HTMLButtonElement>('.test-tab-button')!;
  const speed = (key: string) => element.querySelector<HTMLInputElement>(`#define_game_speed_${key}`)!;
  const selected = () => rows().findIndex(row => row.classList.contains('active'));
  const dialog = () => element.querySelector<HTMLElement>('app-discard-changes-dialog')!;
  const context = () => fixture.debugElement.injector.get(AdventureContext);
  const asked = () => context().discardRequest() !== null;
  const stored = (call = 0) => asRecord(updateAdventure.mock.calls[call][3]);

  /** Selects the first map and edits its Mobile section. */
  async function editMapMobile() {
    await click(rows()[0]);
    await mapTab('Mobile Config');
    await click(speed('map_mobile'));
  }

  describe('action bars', () => {
    it('shows none in a global section without changes, and one with Save and Cancel once edited', async () => {
      expect(globalHost().querySelector('app-section-actions')).toBeNull();

      await click(speed('general'));
      expect(save(globalHost())!.disabled).toBe(false);
      expect(cancel(globalHost())!.disabled).toBe(false);
      expect(test(globalHost())).toBeNull();

      await click(cancel(globalHost())!);
      expect(globalHost().querySelector('app-section-actions')).toBeNull();
      expect(speed('general').checked).toBe(true);
    });

    it('always shows one in a map tab, with Test, and Save and Cancel disabled until edited', async () => {
      await click(rows()[0]);
      await mapTab('Desktop Config');

      expect([save(mapHost())!.disabled, cancel(mapHost())!.disabled, test(mapHost()).disabled]).toEqual([true, true, false]);

      await click(speed('map_desktop'));
      expect([save(mapHost())!.disabled, cancel(mapHost())!.disabled, test(mapHost()).disabled]).toEqual([false, false, true]);
    });

    it('leaves a section without changes when a field is entered and left', async () => {
      await click(rows()[0]);
      await mapTab('General Device Config');
      const slider = mapHost().querySelector<HTMLInputElement>('input[type="range"]')!;
      slider.dispatchEvent(new Event('focus'));
      slider.dispatchEvent(new Event('blur'));
      await settle();

      expect([save(mapHost())!.disabled, test(mapHost()).disabled]).toEqual([true, false]);
    });
  });

  describe('Test', () => {
    it('is disabled everywhere and names every section with changes, until they are saved or cancelled', async () => {
      await click(speed('general'));
      await editMapMobile();
      await mapTab('Desktop Config');

      const reason = 'Unsaved changes in: Global parameters: General Device, Mobile Config.';
      expect(test(mapHost()).disabled).toBe(true);
      expect(mapHost().querySelector('.test-blocked')!.textContent).toContain(reason);
      await mapTab('Map List');
      expect(all('app-map-list .test-blocked').map(text => text.textContent)).toEqual([expect.stringContaining(reason)]);
      expect(all<HTMLButtonElement>('app-map-list .test-button').map(button => button.disabled)).toEqual([true, true]);

      await click(save(globalHost())!);
      expect(element.querySelector('app-map-list .test-blocked')!.textContent).toContain('Unsaved changes in: Mobile Config.');

      await mapTab('Mobile Config');
      await click(cancel(mapHost())!);
      expect(element.querySelector('.test-blocked')).toBeNull();
      expect(test(mapHost()).disabled).toBe(false);
    });

    it('is disabled while a template version is changed and not saved', async () => {
      await click(rows()[0]);
      await mapTab('Mobile Config');

      context().replaced.set([{ mapIndex: 0, from: 'v1', to: 'v2' }]);
      await settle();

      expect(test(mapHost()).disabled).toBe(true);
      expect(mapHost().querySelector('.test-blocked')!.textContent).toContain('template version');
      expect(save(mapHost())!.disabled).toBe(false);
    });

    it('does not select a row whose disabled Test is clicked', async () => {
      await click(speed('general'));

      const button = rows()[1].querySelector<HTMLButtonElement>('.test-button')!;
      await click(button.parentElement!);

      expect(selected()).toBe(-1);
    });

    it('tests the selected map from the bar', async () => {
      const open = vi.spyOn(fixture.debugElement.query(By.directive(MapTestDialogComponent)).componentInstance as MapTestDialogComponent, 'open').mockImplementation(() => undefined);
      await click(rows()[1]);
      await mapTab('Mobile Config');

      await click(test(mapHost()));

      expect(open).toHaveBeenCalledExactlyOnceWith(expect.anything(), expect.objectContaining({ mapName: 'b' }), 'mobile');
    });
  });

  describe('saving', () => {
    it('blocks Test and Save while a save is not answered', async () => {
      const answer = new Subject<unknown>();
      updateAdventure.mockReturnValue(answer);
      await editMapMobile();

      await click(save(mapHost())!);
      expect([save(mapHost())!.disabled, cancel(mapHost())!.disabled, test(mapHost()).disabled]).toEqual([true, true, true]);
      expect(mapHost().querySelector('.test-blocked')!.textContent).toContain('Saving');

      answer.next({});
      await settle();
      expect(test(mapHost()).disabled).toBe(false);
    });

    it('keeps Save available after a failure, and sends everything again', async () => {
      updateAdventure.mockReturnValueOnce(throwError(() => new Error('down')));
      await editMapMobile();
      await click(save(mapHost())!);

      expect([save(mapHost())!.disabled, test(mapHost()).disabled]).toEqual([false, true]);
      expect(mapHost().querySelector('.test-blocked')!.textContent).toContain('The last save failed');
      // the failure belongs to the adventure: global sections offer it too
      expect(save(globalHost())).not.toBeNull();

      await click(save(mapHost())!);
      expect(stored(1)).toEqual(stored(0));
      expect([save(mapHost())!.disabled, test(mapHost()).disabled]).toEqual([true, false]);
      expect(globalHost().querySelector('app-section-actions')).toBeNull();
    });

    it('returns to the values last saved when cancelled after a failure', async () => {
      updateAdventure.mockReturnValueOnce(throwError(() => new Error('down')));
      await editMapMobile();
      await click(save(mapHost())!);

      await click(cancel(mapHost())!);

      expect(speed('map_mobile').checked).toBe(false);
      expect(selected()).toBe(0);
      expect([cancel(mapHost())!.disabled, test(mapHost()).disabled]).toEqual([true, false]);
      expect(JSON.stringify(fixture.componentInstance.globalAdventure()!.getSnakeParams())).not.toContain('mobile');
    });

    it('asks before a Cancel that reloads another edited section', async () => {
      updateAdventure.mockReturnValueOnce(throwError(() => new Error('down')));
      await editMapMobile();
      await click(save(mapHost())!);
      await click(speed('general'));

      await click(cancel(mapHost())!);
      expect(dialog().textContent).toContain('Global parameters: General Device');
      await click(dialog().querySelector<HTMLElement>('.keep-editing')!);
      expect(speed('general').checked).toBe(false);
      expect(save(mapHost())!.disabled).toBe(false);

      await click(cancel(mapHost())!);
      await click(dialog().querySelector<HTMLElement>('.discard-changes')!);
      expect(speed('general').checked).toBe(true);
      expect(speed('map_mobile').checked).toBe(false);
    });

    it('drops a map that could not be created when cancelled', async () => {
      updateAdventure.mockReturnValueOnce(throwError(() => new Error('down')));
      await click(all('app-map-list .map-actions button')[0]);
      const name = element.querySelector<HTMLInputElement>('app-map-list-element input')!;
      name.value = 'new';
      name.dispatchEvent(new Event('input'));
      await settle();
      await click('app-map-list-element .sb-btn--green');
      await mapTab('General Device Config');

      await click(cancel(mapHost())!);

      expect(rows().length).toBe(2);
      expect(element.querySelector('app-edit-map-parameters')).toBeNull();
    });
  });

  describe('changing map', () => {
    for (const [name, button] of [['Keep editing', '.keep-editing'], ['closing the dialog', '.btn-close']] as const) {
      it(`keeps the map and its changes on ${name}`, async () => {
        await editMapMobile();
        await mapTab('Map List');

        await click(rows()[1]);
        expect(dialog().textContent).toContain('Mobile Config');
        await click(dialog().querySelector<HTMLElement>(button)!);

        expect(selected()).toBe(0);
        await mapTab('Mobile Config');
        expect(speed('map_mobile').checked).toBe(true);
        expect(save(mapHost())!.disabled).toBe(false);
      });
    }

    it('shows the other map on Discard changes, with the first one as last saved', async () => {
      await editMapMobile();
      await mapTab('Map List');
      await click(rows()[1]);
      await click(dialog().querySelector<HTMLElement>('.discard-changes')!);

      expect(selected()).toBe(1);
      expect(element.querySelector('app-map-list .test-blocked')).toBeNull();
      await click(rows()[0]);
      await mapTab('Mobile Config');
      expect(speed('map_mobile').checked).toBe(false);
      expect(updateAdventure).not.toHaveBeenCalled();
    });

    it('asks before creating a map', async () => {
      await editMapMobile();
      await mapTab('Map List');
      await click(all('app-map-list .map-actions button')[0]);
      expect(rows().length).toBe(2);

      await click(dialog().querySelector<HTMLElement>('.discard-changes')!);
      expect(rows().length).toBe(3);
    });

    it('asks nothing for the map already selected, nor without changes, nor for global ones', async () => {
      await editMapMobile();
      await mapTab('Map List');
      await click(rows()[0]);
      expect(asked()).toBe(false);
      await mapTab('Mobile Config');
      await click(cancel(mapHost())!);

      await click(speed('general'));
      await mapTab('Map List');
      await click(rows()[1]);
      expect(asked()).toBe(false);
      expect(selected()).toBe(1);
      expect(speed('general').checked).toBe(false);
      expect(save(globalHost())!.disabled).toBe(false);
    });

    it('names in the delete dialog the sections whose changes will be lost, and keeps the selection', async () => {
      await click(speed('general'));
      await editMapMobile();
      await mapTab('Map List');

      await click(rows()[1].querySelector<HTMLElement>('.delete-map')!);

      const lost = element.querySelector('app-map-list .lost-changes')!.textContent!;
      expect(lost).toContain('Mobile Config');
      expect(lost).not.toContain('Global');
      expect(selected()).toBe(0);
    });
  });

  it('opens one part of the adventure at a time, the maps first, and keeps what is not saved in the others (spec: Parts of the adventure)', async () => {
    const choices = all('.panel-choice');
    const open = () => all('section.panel').filter(panel => !panel.hidden).map(panel => panel.id);
    expect(choices.map(choice => choice.querySelector('.panel-title')?.textContent)).toEqual(['Description', 'Global parameters', 'Map editor', 'JSON result']);
    expect(choices.map(choice => choice.querySelector('app-menu-art img, app-menu-art .fas') !== null)).toEqual([true, true, true, true]);
    expect(open()).toEqual(['panel_maps']);
    expect(choices.map(choice => choice.getAttribute('aria-expanded'))).toEqual(['false', 'false', 'true', 'false']);

    await click(choices[1]);
    expect(open()).toEqual(['panel_global']);
    await click(speed('general'));
    await click(choices[0]);
    await click(choices[1]);
    expect(save(globalHost())!.disabled).toBe(false);
  });

  it('shows the picture of each device in the tabs (spec: site-theme)', async () => {
    const pictures = (tabs: string) => all(tabs + ' > .tab > .tablinks img').map(image => image.getAttribute('src'));
    const devices = ['assets/menus/all-devices.webp', 'assets/menus/desktop.webp', 'assets/menus/mobile.webp'];
    expect(pictures('#panel_global')).toEqual(devices);
    await click(rows()[0]);
    expect(pictures('app-map-editor')).toEqual(['assets/menus/map.webp', ...devices]);
  });

  it('keeps a published adventure published when its name changes, and shows the new name (spec: Changing the details in the editor)', async () => {
    const preview = element.querySelector<HTMLElement>('app-adventure-preview')!;
    expect(preview.querySelector<HTMLInputElement>('#published')!.checked).toBe(true);

    const name = preview.querySelector<HTMLInputElement>('input.form-control')!;
    name.value = 'Renamed';
    name.dispatchEvent(new Event('input'));
    await settle();
    const answer = new Subject<unknown>();
    updateAdventure.mockReturnValue(answer);
    await click(all('button', preview).find(button => button.textContent?.includes('Save'))!);
    expect(updateAdventure).toHaveBeenCalledWith('abc', 'Renamed', '', null, true);

    answer.next({});
    await fixture.whenStable();
    expect(element.querySelector('h1')?.textContent).toBe('Renamed');
  });
});
