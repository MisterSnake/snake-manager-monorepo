import { ComponentFixture, TestBed } from '@angular/core/testing';
import { testImports, testProviders } from '../../../testing/test-setup';
import type { OpcionesJuego } from '../../engine/snake-engine';
import { GlobalAdventure } from '../../models/globalAdventure';
import { GamePlayerService } from '../../services/game-player.service';
import { MapTestDialogComponent } from './map-test-dialog.component';
import { AdventureContext } from '../../variables/adventure-context';
import { withoutSectionIds } from '../../../testing/section-ids';

describe('MapTestDialogComponent', () => {
  const player = { play: vi.fn<(load: () => Promise<unknown>, options: OpcionesJuego) => Promise<void>>() };
  let fixture: ComponentFixture<MapTestDialogComponent>;
  let adventure: GlobalAdventure;

  const conditions = { verify_range: { value: { global_condition_name: 'keys' }, min: 3 } };
  const onStart = { set_conditions: [{ global_condition_name: 'door', set_value: true }] };

  beforeEach(async () => {
    player.play.mockClear();
    await TestBed.configureTestingModule({
      imports: [MapTestDialogComponent, ...testImports],
      providers: [...testProviders, { provide: GamePlayerService, useValue: player }],
    }).compileComponents();
    fixture = TestBed.createComponent(MapTestDialogComponent);
    adventure = new GlobalAdventure();
    adventure.loadConfiguration({
      custom_maps: [{ name: 'a' }, { name: 'b', general: { on_start: onStart, conditions } }, { name: 'c' }]
    });
    fixture.detectChanges();
  });

  const find = <T extends HTMLElement>(selector: string) => fixture.nativeElement.querySelector(selector) as T;
  const select = () => find<HTMLSelectElement>('select');
  const keys = () => find<HTMLInputElement>('#map-test-keys');

  function open(mapIndex: number) {
    fixture.componentInstance.open(adventure, adventure.mapList![mapIndex]);
    fixture.detectChanges();
  }

  it('offers one level per map, preselects the map position and lists its variables', () => {
    open(1);

    expect(Array.from(select().options, option => option.value)).toEqual(['1', '2', '3']);
    expect(select().value).toBe('2');
    expect(keys().value).toBe('0');
    expect(find<HTMLInputElement>('#map-test-door').checked).toBe(false);
  });

  it('shows no test-only values for a map without variables', () => {
    open(0);

    expect(find('fieldset')).toBeNull();
  });

  it('starts the test within the click, with the chosen level and values', async () => {
    open(1);
    select().value = '3';
    select().dispatchEvent(new Event('change'));
    keys().value = '3';
    keys().dispatchEvent(new Event('input'));

    find('.accept-button').click();

    expect(player.play).toHaveBeenCalledOnce();
    const [load, options] = player.play.mock.calls[0];
    expect(options).toEqual({ mapa: 3, singleMap: true, globalVariables: { door: false, keys: 3 } });
    expect(withoutSectionIds(await load())).toEqual({ custom_maps: [{}, {}, { name: 'b', general: { on_start: onStart, conditions } }] });
    expect(JSON.stringify(adventure.getSnakeParams())).not.toContain('globalVariables');
  });

  describe('with library templates (spec: template-references)', () => {
    const configuration = { custom_maps: [{ name: 'a', general: { fruit_list: [{ user_template: 'u1' }] } }] };

    function openWith(expand: () => Promise<object | null>) {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [MapTestDialogComponent, ...testImports],
        providers: [...testProviders, { provide: GamePlayerService, useValue: player }, { provide: AdventureContext, useValue: { expand, expansionError: () => 'The public template "Gone" has been removed' } }],
      });
      fixture = TestBed.createComponent(MapTestDialogComponent);
      adventure = new GlobalAdventure();
      adventure.loadConfiguration(configuration);
      fixture.detectChanges();
      open(0);
    }

    it("tests with the template's body, without saving (Map test with a new reference)", async () => {
      const expanded = { custom_maps: [{ general: {
        fruit_list: [{ template: '__ut_u1' }], on_start: onStart
      } }] };
      openWith(() => Promise.resolve(expanded));
      expect(find<HTMLButtonElement>('.accept-button').disabled).toBe(true);
      await fixture.whenStable();
      fixture.detectChanges();

      expect(find('#map-test-door')).not.toBeNull();
      find('.accept-button').click();
      await expect(player.play.mock.calls[0][0]()).resolves.toEqual(expanded);
    });

    it('shows the error instead of starting the game when the expansion fails', async () => {
      openWith(() => Promise.resolve(null));
      await fixture.whenStable();
      await new Promise(resolve => setTimeout(resolve));
      fixture.detectChanges();

      expect(find('.expansion-failed')).not.toBeNull();
      // what the API said, naming the template (Opening a map with a removed template)
      expect(find('.expansion-failed').textContent).toContain('"Gone" has been removed');
      expect(find<HTMLButtonElement>('.accept-button').disabled).toBe(true);
    });
  });

  it('forgets the typed values and starts nothing when closed without Accept', () => {
    open(1);
    keys().value = '3';
    keys().dispatchEvent(new Event('input'));
    find('.btn-close').click();

    open(1);

    expect(keys().value).toBe('0');
    expect(player.play).not.toHaveBeenCalled();
  });
});
