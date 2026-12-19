import { ComponentFixture, TestBed } from '@angular/core/testing';
import { testImports, testProviders } from '../../../testing/test-setup';
import { FailStrategyList } from '../../models/failStrategy';
import { FailStrategyListComponent } from './fail-strategy-list.component';

describe('FailStrategyListComponent', () => {
  let fixture: ComponentFixture<FailStrategyListComponent>;
  let el: HTMLElement;
  let list: FailStrategyList;
  let changes: number;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FailStrategyListComponent, ...testImports],
      providers: testProviders
    }).compileComponents();
  });

  function create(value: unknown = []) {
    list = FailStrategyList.from(value);
    fixture = TestBed.createComponent(FailStrategyListComponent);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('list', list);
    fixture.componentRef.setInput('key', 'k');
    changes = 0;
    fixture.componentInstance.changed.subscribe(() => changes++);
    fixture.detectChanges();
  }

  const byId = <T extends HTMLElement>(id: string) => el.querySelector<T>('#' + id)!;
  function click(id: string) {
    byId(id).click();
    fixture.detectChanges();
  }
  function choose(id: string, value: string) {
    const select = byId<HTMLSelectElement>(id);
    select.value = value;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }
  function type(id: string, value: string) {
    const input = byId<HTMLInputElement>(id);
    input.value = value;
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  it('builds a search with retries, expansion and one margin (spec: Expand with margin)', () => {
    create();

    click('k_addSearch');
    choose('k_0_retryMode', 'count');
    type('k_0_retry', '3');
    choose('k_0_expandMode', 'count');
    type('k_0_expand', '3');
    type('k_0_margin', '6');

    expect(list.getSnakeParams()).toEqual([{ retry: 3, expand: 3, margin: 6 }]);
    expect(changes).toBe(6);
  });

  it('switches to separate margins and sets the enemies margin (spec: Separate margins)', () => {
    create([{ retry: 3, margin: 6 }]);

    click('k_0_separateMargins');
    type('k_0_opponents', '4');

    expect(byId('k_0_margin')).toBeNull();
    expect(list.getSnakeParams()).toEqual([{ retry: 3, margin_oponents: 4 }]);
  });

  it('lays the separate margins out as a table, one column per kind and one row for the reduction', () => {
    create([{ margin_snake: 2, margin_variation_items: 1 }]);
    fixture.componentRef.setInput('problems', [{ path: '/0/margin_snake', message: 'must be at least 0' }]);
    fixture.detectChanges();

    const table = el.querySelector('.margins-table')!;
    expect([...table.querySelectorAll('thead th')].map(th => th.textContent?.trim())).toEqual(['', 'Enemies', 'Snake', 'Items']);
    const rows = [...table.querySelectorAll('tbody tr')];
    expect(rows.map(row => row.querySelector('th')?.textContent?.trim())).toEqual(['Minimum distance (cells)', 'Lowered by, per rejected cell']);
    expect([...rows[0].querySelectorAll('input')].map(input => input.id)).toEqual(['k_0_opponents', 'k_0_snake', 'k_0_items']);
    expect([...rows[1].querySelectorAll('input')].map(input => input.value)).toEqual(['', '', '1']);
    expect([...rows[0].querySelectorAll('input')].map(input => input.placeholder)).toEqual(['6 (default)', '0 (default)', '0 (default)']);
    expect([...rows[1].querySelectorAll('input')].map(input => input.placeholder)).toEqual(['1 (default)', '1 (default)', '1 (default)']);
    expect(byId('k_0_snake').classList).toContain('is-invalid');
  });

  it('says the item is discarded when the last search finds no cell, until a strategy follows it', () => {
    create([{ expand: 1 }]);
    const explanation = () => el.querySelector('.strategy-explanation')?.textContent?.trim();
    const offOption = () => byId<HTMLSelectElement>('k_0_retryMode').options[0].textContent?.trim();
    expect(offOption()).toBe('Go to the next strategy');

    expect(explanation()).toContain('If there is none, the item is discarded, because there is no next strategy to go to.');
    choose('k_0_retryMode', 'count');
    type('k_0_retry', '2');
    expect(explanation()).toContain('tries again on each of the next 2 turns, and then the item is discarded, because there is no next strategy to go to.');

    click('k_addGiveUp');
    expect(explanation()).toContain('and then goes on to the next strategy.');
  });

  it('explains each strategy in plain words, following its settings', () => {
    create([{ retry: 3, expand: 2 }, { another: { postpone: 2, times: 1, take_effects: true } }, { ignore: true }]);
    const explanations = () => Array.from(el.querySelectorAll('.strategy-explanation')).map(p => p.textContent?.trim());

    expect(el.querySelector('.strategies-intro')?.textContent).toContain('tries these strategies in order');
    expect(explanations()).toEqual([
      "Looks for a free cell in the item's own cell or region, grown by 2 cells on every side. "
        + 'If there is none, it tries again on each of the next 3 turns, and then goes on to the next strategy.',
      'The item is postponed: it goes 2 places back in the queue of items waiting to be placed (queue places, not turns). '
        + 'After being postponed 1 time, it is discarded. The next item waiting in the queue is placed in its place. '
        + 'When it is discarded, it counts as eaten towards the fruits needed to clear the map (no score and no growth).',
      'The item is discarded.'
    ]);
    expect(el.querySelector('.margins-help')?.textContent).toContain("An empty box uses the game's value");

    expect(el.querySelector('.strategies-help')).toBeNull();
    click('k_help');
    expect(byId('k_help').getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector('.strategies-help')?.textContent).toContain('Each try starts over: the full distance and the first cell again');
    click('k_help');
    expect(el.querySelector('.strategies-help')).toBeNull();

    expect(explanations()[2]).toBe('The item is discarded.');

    choose('k_0_retryMode', 'off');
    choose('k_0_expandMode', 'unlimited');
    expect(explanations()[0]).toBe("Looks for a free cell anywhere on the board, starting at the item's own cell or region and growing outwards without limit. "
      + 'If there is none, it goes straight on to the next strategy.');
  });

  it('builds the give-up strategies of the spec', () => {
    create();

    click('k_addGiveUp');
    choose('k_0_postponeMode', 'places');
    type('k_0_postpone', '3');
    type('k_0_times', '2');
    click('k_0_takeEffects');
    click('k_addGiveUp');
    choose('k_1_giveUp', 'another');

    expect(list.getSnakeParams()).toEqual([{ ignore: { postpone: 3, times: 2, take_effects: true } }, { another: true }]);
  });

  it('reorders and removes strategies, and rejects a value that is not a whole number', () => {
    create([{ retry: 1 }, { ignore: true }, { template: 'patient' }]);

    expect(el.querySelector<HTMLSelectElement>('#k_2_use_template')?.value).toBe('patient');
    el.querySelectorAll<HTMLButtonElement>('[aria-label="Move up"]')[1].click();
    fixture.detectChanges();
    click('k_2_remove');
    type('k_1_retry', '-2');

    expect(byId<HTMLInputElement>('k_1_retry').value).toBe('1');
    expect(list.getSnakeParams()).toEqual([{ ignore: true }, { retry: 1 }]);
  });

  it('shows what applies while the list is empty', () => {
    create();
    expect(el.textContent).toContain('None set.');

    fixture.componentRef.setInput('inherited', { source: "the map's list", strategies: FailStrategyList.from([{ retry: 2 }, { ignore: true }]).strategies });
    fixture.detectChanges();

    expect(Array.from(el.querySelectorAll('.inherited-strategy')).map(li => li.textContent)).toEqual(['Search: original place, retry 2', 'Discard']);
    expect(el.textContent).toContain("None set: the map's list applies.");
  });
});
