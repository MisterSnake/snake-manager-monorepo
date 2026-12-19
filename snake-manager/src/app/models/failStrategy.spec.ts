import { ENGINE_DEFAULT_FAIL_STRATEGIES, FailStrategyList, GiveUpStrategy, RawStrategy, SearchStrategy, loadFailStrategy } from './failStrategy';
import { FruitData } from './FruitData';
import { MapParameters } from './mapParameters';

describe('Placement failure strategies', () => {
  it('saves the engine default list unchanged', () => {
    const list = FailStrategyList.from(structuredClone(ENGINE_DEFAULT_FAIL_STRATEGIES));

    expect(list.strategies.map(s => s.kind)).toEqual(['search', 'search', 'search']);
    expect(list.getSnakeParams()).toEqual(ENGINE_DEFAULT_FAIL_STRATEGIES);
  });

  it('accepts one strategy or a list, and saves each as it came', () => {
    expect(FailStrategyList.from({ retry: 5 }).getSnakeParams()).toEqual({ retry: 5 });
    expect(FailStrategyList.from([{ retry: 5 }]).getSnakeParams()).toEqual([{ retry: 5 }]);
    expect(FailStrategyList.from([]).getSnakeParams()).toEqual([]);

    const single = FailStrategyList.from({ retry: 5 });
    single.add(new SearchStrategy());
    expect(single.getSnakeParams()).toEqual([{ retry: 5 }, { expand: false }]);
  });

  it('keeps unknown keys, template uses and unreadable strategies', () => {
    const values = [
      { retry: true, expand: false, margin: 2, note: 'a' },
      { another: { postpone: true, take_effects: { discount_fruit: true }, why: 1 }, b: 2 },
      { ignore: {} },
      { template: 'patient' },
      { retry: { template: 'tries' } },
      { retry: 1, ignore: true },
      'retry'
    ];
    const list = FailStrategyList.from(values);

    expect(list.strategies.map(s => s.kind)).toEqual(['search', 'giveUp', 'giveUp', 'raw', 'raw', 'raw', 'raw']);
    expect(list.getSnakeParams()).toEqual(values);
  });

  it('saves two strategies added to a map in order (spec: Map default)', () => {
    const map = new MapParameters();
    map.loadConfiguration({ game_speed: 3 });
    const list = map.failStrategies ??= new FailStrategyList();
    const search = new SearchStrategy();
    search.retry = 2;
    const giveUp = new GiveUpStrategy();
    list.add(search);
    list.add(giveUp);

    expect(map.getSnakeParams()).toEqual({ game_speed: 3, default_strategy_item_fail: [{ retry: 2 }, { ignore: true }] });

    list.move(giveUp, -1);
    expect(map.getSnakeParams()?.['default_strategy_item_fail']).toEqual([{ ignore: true }, { retry: 2 }]);
  });

  it('leaves out the fail of an item whose strategies are all removed (spec: Empty list)', () => {
    const item = new FruitData();
    item.loadConfiguration({ x: 1, y: 2, fail: [{ retry: 5 }, { expand: true }] });

    for (const strategy of item.fail!.strategies) {
      item.fail!.remove(strategy);
    }

    expect(item.getSnakeParams()).toEqual({ x: 1, y: 2 });
  });

  it('saves retries, expansion and one margin (spec: Expand with margin)', () => {
    const search = new SearchStrategy();
    search.retry = 3;
    search.expand = 3;
    search.margin = 6;

    expect(search.getSnakeParams()).toEqual({ retry: 3, expand: 3, margin: 6 });
  });

  it('switches to separate margins, dropping the single one (spec: Separate margins)', () => {
    const search = loadFailStrategy({ retry: 3, margin: 6, margin_variation: 2 }) as SearchStrategy;

    search.setSeparateMargins(true);
    search.separate.opponents = 4;

    expect(search.getSnakeParams()).toEqual({ retry: 3, margin_oponents: 4 });
  });

  it('keeps the margins of the form it does not edit, and edits them after switching to it', () => {
    const search = loadFailStrategy({ margin: 6, margin_snake: 1 }) as SearchStrategy;
    expect(search.separateMargins).toBe(false);
    expect(search.getSnakeParams()).toEqual({ expand: false, margin: 6, margin_snake: 1 });

    search.setSeparateMargins(true);
    expect(search.separate.snake).toBe(1);
    expect(search.getSnakeParams()).toEqual({ expand: false, margin_snake: 1 });
  });

  it('saves "expand: false" when neither expand nor retry is set, since the game skips an entry without them', () => {
    const search = new SearchStrategy();
    search.separateMargins = true;
    search.separate.opponents = 1;

    expect(search.getSnakeParams()).toEqual({ expand: false, margin_oponents: 1 });
    search.retry = 2;
    expect(search.getSnakeParams()).toEqual({ retry: 2, margin_oponents: 1 });
  });

  it('postpones, at most some times, then applies the discount (spec: Postpone twice then count it)', () => {
    const giveUp = new GiveUpStrategy();
    giveUp.postpone = 3;
    giveUp.times = 2;
    giveUp.takeEffects = true;

    expect(giveUp.getSnakeParams()).toEqual({ ignore: { postpone: 3, times: 2, take_effects: true } });
  });

  it('places the next one instead (spec: Place the next one instead)', () => {
    const giveUp = new GiveUpStrategy();
    giveUp.placeNext = true;

    expect(giveUp.getSnakeParams()).toEqual({ another: true });
  });

  it('describes each strategy for read-only lists', () => {
    const [first, , third] = FailStrategyList.from(ENGINE_DEFAULT_FAIL_STRATEGIES).strategies;
    expect(first.describe()).toBe('Search: original place, retry 3, margin 6');
    expect(third.describe()).toBe('Search: expand without limit, retry 3, margin 4');
    expect(loadFailStrategy({ another: { postpone: true, times: 2 } }).describe())
      .toBe('Discard and place the next one, postpone to the front, at most 2 times');
    expect(new RawStrategy({ template: 'a' }).describe()).toBe('{"template":"a"}');
  });

  it('keeps an item\'s strategies on its copies, and a templated fail raw', () => {
    const item = new FruitData();
    item.loadConfiguration({ x: 1, fail: { retry: 2 } });
    const copy = item.clone();
    (copy.fail!.strategies[0] as SearchStrategy).retry = 9;

    expect(item.getSnakeParams()).toEqual({ x: 1, fail: { retry: 2 } });
    expect(copy.getSnakeParams()).toEqual({ x: 1, fail: { retry: 9 } });

    const templated = new FruitData();
    templated.loadConfiguration({ fail: { template: 'patient' }, y: 0 });
    expect(templated.fail).toBeNull();
    expect(templated.getSnakeParams()).toEqual({ fail: { template: 'patient' }, y: 0 });
  });
});
