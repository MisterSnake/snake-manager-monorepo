import { ComponentFixture, TestBed } from '@angular/core/testing';
import { testImports, testProviders } from '../../../testing/test-setup';
import type { OpcionesJuego } from '../../engine/snake-engine';
import { GlobalAdventure } from '../../models/globalAdventure';
import { GamePlayerService } from '../../services/game-player.service';
import { MapTestDialogComponent } from './map-test-dialog.component';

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
    await expect(load()).resolves.toEqual({ custom_maps: [{}, {}, { name: 'b', general: { on_start: onStart, conditions } }] });
    expect(JSON.stringify(adventure.getSnakeParams())).not.toContain('globalVariables');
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
