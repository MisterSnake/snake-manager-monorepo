import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { Subject } from 'rxjs';
import { EngineLoaderService } from 'src/app/engine/engine-loader.service';
import { testImports, testProviders } from '../../../testing/test-setup';
import { eEmitEvent } from '../../enums/eEmitEvent';
import { AdventureGlobalParameters } from '../../models/adventureGlobalParameters';
import { EmitEvent } from '../../models/EmitEvent';
import { MapParameters } from '../../models/mapParameters';
import { SectionParameters } from '../../models/sectionParameters';
import { EventBusService } from '../../services/event-bus.service';
import { asRecord } from '../../utils';
import { AdventureContext } from '../../variables/adventure-context';
import { EnemyQuantitiesComponent } from '../enemy-quantities/enemy-quantities.component';
import { SectionCommand } from './section-context';
import { SectionHostControls, SectionParametersComponent, SectionScope } from './section-parameters.component';

/** The menus of a section with their real children: order and pictures (specs: game-parameters, site-theme). */
describe('Menus of the section editor', () => {
  let fixture: ComponentFixture<SectionParametersComponent>;
  let el: HTMLElement;
  let events: Subject<SectionCommand>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SectionParametersComponent, ...testImports],
      providers: [...testProviders, AdventureContext, { provide: EngineLoaderService, useValue: { loadGraphicsTools: () => Promise.resolve(null), loadConfigurationTools: () => Promise.resolve(null) } }]
    });
  });

  function create(section: SectionParameters, scope: SectionScope) {
    fixture = TestBed.createComponent(SectionParametersComponent);
    el = fixture.nativeElement;
    events = new Subject<SectionCommand>();
    fixture.componentRef.setInput('section', section);
    fixture.componentRef.setInput('scope', scope);
    fixture.componentRef.setInput('key', 'k');
    fixture.componentRef.setInput('hostGroup', new FormGroup<SectionHostControls>({}));
    fixture.componentRef.setInput('events', events.asObservable());
    fixture.detectChanges();
  }

  const map = (configuration: object) => {
    const section = new MapParameters();
    section.loadConfiguration(configuration);
    return section;
  };
  const withProfile = { define_templates: [{ template_name: 'boss', _editor: { kind: 'map_section' }, template_value: { game_speed: 9 } }], template: 'boss' };

  /** Each menu with its picture, and `fields` where the main fields start, in order (not those of a template's body). */
  const menus = () => Array.from(el.querySelectorAll<HTMLElement>('.sb-menu, .sb-menu--hero, .number-field:not(.number-field + .number-field)'))
    .filter(block => !block.matches('.section-blocks .section-blocks *')).map(block => {
    if (block.classList.contains('number-field')) {
      return 'fields';
    }
    const header = block.querySelector('.card-header')!;
    const picture = header.querySelector('app-menu-art img')?.getAttribute('src')?.replace(/^assets\/menus\/|\.webp$/g, '');
    return `${header.querySelector('.sb-menu-title')!.textContent!.trim().replace(/:$/, '')} | ${picture}`;
  });
  const LAST = [
    'Map graphics | graphics', 'When the player loses a life | lose-a-life', 'Automatic Map Generation | map-generation',
    'When an item cannot be placed | item-not-placed', 'Events | events', 'Templates defined here | templates'
  ];
  const QUANTITIES = [
    'fields', 'Fruit required | required-fruit', 'Simultaneous fruit | simultaneous-fruit', 'Item limit | item-limit',
    'Define Enemy Quantities | enemy-quantities'
  ];

  it('shows the board first in a map section, and a picture in every menu (spec: Order in a map section)', () => {
    create(map(withProfile), 'map');

    expect(menus()).toEqual(['Map profile template | templates', 'Board definition | board', ...QUANTITIES, ...LAST]);
  });

  it('shows no board in a global section, and the dimensions with the main fields (spec: Order in a global section)', () => {
    create(new AdventureGlobalParameters(), 'global');

    expect(menus()).toEqual(['fields', 'Board dimensions | board-small', ...QUANTITIES.slice(1), ...LAST]);
  });

  it('gives the map graphics a group of their own (spec: Groups)', () => {
    create(map({}), 'map');

    const groups: string[][] = [];
    for (const block of el.querySelectorAll('.group-title, .group-title ~ * .sb-menu-title, .group-title ~ .sb-menu .sb-menu-title')) {
      if (block.matches('.group-title')) {
        groups.push([block.textContent!.trim()]);
      } else {
        groups.at(-1)!.push(block.textContent!.trim());
      }
    }
    expect(groups.map(([title]) => title)).toEqual(['Game and snake', 'Fruit and enemies', 'Look', 'Rules and events']);
    expect(groups[2]).toEqual(['Look', 'Map graphics']);
  });

  it('shows the pictures of the menus whose value comes from a template', () => {
    const template = { template: 'x' };
    create(map({ fruit_required: template, simultaneous_fruits: template, limit_item_quantity: template, enemy_details: template, on_die: template }), 'map');

    expect(menus()).toEqual(expect.arrayContaining([
      'Fruit required | required-fruit', 'Simultaneous fruit | simultaneous-fruit', 'Item limit | item-limit',
      'Enemies | enemy-quantities', 'On die | lose-a-life'
    ]));
  });

  it('gives the golden frame to the board and the map graphics, which are folded (spec: Folded in a map section, Global section)', () => {
    const framed = () => Array.from(el.querySelectorAll('.sb-menu--hero .sb-menu-title'), title => title.textContent!.trim());
    create(map({}), 'map');
    expect(framed()).toEqual(['Board definition', 'Map graphics']);
    const header = el.querySelector<HTMLElement>('.map-graphics > .card-toggle')!;
    expect(header.querySelector('app-menu-art')!.className).toContain('menu-art--board');
    expect(header.querySelector('.card-summary')!.textContent).toBe('None set: the game decides');
    expect(header.getAttribute('aria-expanded')).toBe('false');
    header.click();
    fixture.detectChanges();
    expect(header.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector<HTMLElement>('.map-graphics > .card-body')!.hidden).toBe(false);

    create(new AdventureGlobalParameters(), 'global');
    expect(framed()).toEqual(['Map graphics']);
  });

  it('shows a picture, the title and the summary of each group of the map graphics (spec: Groups of Map graphics)', () => {
    create(map({}), 'map');
    el.querySelector<HTMLElement>('.map-graphics > .card-toggle')!.click();
    fixture.detectChanges();
    const groups = Array.from(el.querySelectorAll('.graphics-group-header'), header => [
      header.querySelector('.group-name')!.textContent, header.querySelector('app-menu-art img')?.getAttribute('src'), header.querySelector('.group-summary')!.textContent
    ]);
    expect(groups).toEqual([
      ['Elements', 'assets/menus/graphic-elements.webp', 'None set'], ['Walls', 'assets/menus/graphic-walls.webp', 'None set'],
      ['Effects', 'assets/menus/graphic-effects.webp', 'None set'], ['Colors and styles', 'assets/menus/graphic-styles.webp', 'None set']
    ]);
  });

  it('gives the board a lower header while it is not defined (spec: Board not defined)', () => {
    create(map({}), 'map');

    const board = el.querySelector('app-board .sb-menu--hero')!;
    expect(board.querySelector('app-menu-art')!.className).toContain('menu-art--board-low');
    expect(board.textContent).toContain('Not defined');

    el.querySelector<HTMLInputElement>('#defineBoardParametersCheckBox_k_board')!.click();
    fixture.detectChanges();
    expect(board.querySelector('app-menu-art')!.className).not.toContain('menu-art--board-low');
    expect(board.querySelector('app-walls')).not.toBeNull();
  });

  it('keeps the enemy quantities following the board, which now comes before them', () => {
    const walls = Array.from({ length: 15 }, () => new Array(20).fill(0));
    const section = map({ walls, enemy_details: {
      quantities: { normal: { min: 1, max: 1, _editor: { board_sync: true } } },
      enemy_definitions: { normal: [{ x: 5, y: 5, direction: 'up' }] }
    } });
    const saved = asRecord(asRecord(section.getSnakeParams())['enemy_details']);
    create(section, 'map');
    const enemies: EnemyQuantitiesComponent = fixture.debugElement.query(By.directive(EnemyQuantitiesComponent)).componentInstance;
    expect(enemies.normalEnemyListQuantity()).toBe(1);

    TestBed.inject(EventBusService).emit(new EmitEvent(eEmitEvent.changeBoardDefinedNormalEnemies, 3));
    fixture.detectChanges();
    expect(enemies.normalEnemyListQuantity()).toBe(3);

    // Cancel goes back to the saved ones, and Save writes both the board's enemies and their quantities
    events.next('cancel');
    fixture.detectChanges();
    expect(enemies.normalEnemyListQuantity()).toBe(1);
    events.next('save');
    expect(section.getSnakeParams()).toEqual(expect.objectContaining({
      enemy_details: { quantities: saved['quantities'], enemy_definitions: { ...asRecord(saved['enemy_definitions']), erratic: [] } }
    }));
  });

  it('defines the enemy quantities when the board is defined', () => {
    create(map({}), 'map');

    el.querySelector<HTMLInputElement>('#defineBoardParametersCheckBox_k_board')!.click();
    fixture.detectChanges();

    expect(el.querySelector<HTMLElement>('app-enemy-quantities .card-body')).not.toBeNull();
  });
});
