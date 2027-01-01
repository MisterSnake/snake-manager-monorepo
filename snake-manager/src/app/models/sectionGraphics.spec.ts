import { AdventureGlobalParameters } from './adventureGlobalParameters';
import { FruitData } from './FruitData';
import { MapParameters } from './mapParameters';
import { EFFECT_PLACES, ELEMENT_PLACES, GraphicSlot, SectionGraphics, WallZone, ZoneRange, usesGraphics } from './sectionGraphics';
import { TemplateUse } from './templateUse';
import { JsonObject } from '../utils';

const definition = { animation: [{ sphere: { size: 60 } }], duration: 1 };

function use(name: string): TemplateUse {
  const result = TemplateUse.fromConfiguration({ template: name });
  if (result === null) {
    throw new Error('not a template use');
  }
  return result;
}

function roundTrip(appearance: JsonObject): JsonObject | null {
  return new SectionGraphics(appearance).getSnakeParams();
}

describe('A copy of a GraphicSlot', () => {
  it.each([
    ['a use with parameters', { template: { template_name: 'gem', size: 5 } }],
    ['settings', { default_graphic: { color: { red: 1, green: 2, blue: 3 } } }],
    ['a kept value', definition],
    ['nothing', undefined]
  ])('puts back %s in the same slot, however it was edited', (_kind, value) => {
    const slot = GraphicSlot.from(value);
    const edits: (() => void)[] = [
      () => { if (slot.use !== null) { slot.use.parameters['size'] = 9; } slot.settings?.set('color', null); },
      () => slot.choose(use('other')),
      () => slot.chooseDefault(),
      () => slot.clear()
    ];
    const copy = slot.copy();
    for (const edit of edits) {
      edit();
      slot.restore(copy);
      expect(slot.getSnakeParams()).toEqual(value);
    }
  });

  it('leaves an item saved in the short form as it was loaded', () => {
    const item = new FruitData();
    const loaded = { graphic: { template: { template_name: 'gem', size: 5 } } };
    item.loadConfiguration(loaded);
    const slot = item.graphic.slot('entity');
    const copy = slot.copy();
    slot.use!.parameters = { size: 9 };
    expect(item.graphic.short).toBe(false);
    slot.restore(copy);
    expect(item.graphic.short).toBe(true);
    expect(item.getSnakeParams()).toEqual(loaded);
  });
});

describe('SectionGraphics', () => {
  it('reads and writes a template in every place', () => {
    const graphics = new SectionGraphics();
    [...ELEMENT_PLACES, ...EFFECT_PLACES].forEach((place, i) => graphics.slot(place).choose(use(`g${i}`)));
    const saved = graphics.getSnakeParams();
    expect(saved).toEqual({
      graphic_defaults: {
        snake: { head: { template: 'g0' }, body: { template: 'g1' } },
        item: { entity: { template: 'g2' }, on_eat: { template: 'g6' } },
        normal_enemy: { entity: { template: 'g3' }, on_player_crash: { template: 'g8' } },
        erratic_enemy: { entity: { template: 'g4' }, on_player_crash: { template: 'g9' } },
        walls: { entity: { template: 'g5' }, on_player_crash: { template: 'g7' } }
      }
    });
    const read = new SectionGraphics(saved);
    expect(read.count).toBe(10);
    expect(read.slot({ entity: 'walls', role: 'entity' }).use?.name).toBe('g5');
    expect(read.getSnakeParams()).toEqual(saved);
  });

  it.each([
    ['a template', { template: 'Coin' }],
    ['a template with parameters', { template: { template_name: 'Coin', size: 60 } }],
    ['a user template', { user_template: '65f000000000000000000001' }],
    ['a public template', { public_template: { template_name: '65f000000000000000000002', size: 60 } }],
    ['an inner template', { inner_template: 'Coin' }]
  ])('chooses %s', (_, value) => {
    const graphics = new SectionGraphics({ graphic_defaults: { item: { entity: value } } });
    expect(graphics.slot({ entity: 'item', role: 'entity' }).use).not.toBeNull();
    expect(graphics.getSnakeParams()).toEqual({ graphic_defaults: { item: { entity: value } } });
  });

  it.each([
    ['a name', 'golden'], ['a definition', definition], ['a template with other keys', { template: 'Coin', duration: 3 }]
  ])('keeps %s, read-only, until it is cleared or replaced', (_, value) => {
    const appearance = { graphic_defaults: { walls: { entity: value, on_player_crash: { template: 'Sparks' } } } };
    const graphics = new SectionGraphics(appearance);
    const slot = graphics.slot({ entity: 'walls', role: 'entity' });
    expect(slot.use).toBeNull();
    expect(slot.kept).toEqual(value);
    expect(graphics.getSnakeParams()).toEqual(appearance);
    slot.choose(use('Ice'));
    expect(graphics.getSnakeParams()).toEqual({ graphic_defaults: { walls: { entity: { template: 'Ice' }, on_player_crash: { template: 'Sparks' } } } });
    slot.clear();
    expect(graphics.getSnakeParams()).toEqual({ graphic_defaults: { walls: { on_player_crash: { template: 'Sparks' } } } });
  });

  describe('short forms', () => {
    it.each([
      ['a name', { item: 'coin' }], ['a definition', { item: definition }], ['a template', { item: { template: 'Coin' } }],
      ['the fruit alias', { fruit: 'coin' }], ['the alias with roles', { fruit: { entity: 'coin', on_eat: 'spark' } }],
      ['both names of the item', { item: 'coin', fruit: { on_eat: 'spark' } }], ['the whole snake', { snake: 'green' }]
    ])('reads %s and saves it as loaded', (_, defaults) => {
      expect(roundTrip({ graphic_defaults: defaults })).toEqual({ graphic_defaults: defaults });
    });

    it('writes the roles of an entity once it is changed, and leaves the others alone', () => {
      const graphics = new SectionGraphics({ graphic_defaults: { fruit: 'coin', walls: 'brick' } });
      expect(graphics.slot({ entity: 'item', role: 'entity' }).kept).toBe('coin');
      graphics.slot({ entity: 'item', role: 'on_eat' }).choose(use('Sparks'));
      expect(graphics.getSnakeParams()).toEqual({ graphic_defaults: { item: { entity: 'coin', on_eat: { template: 'Sparks' } }, walls: 'brick' } });
    });

    it('keeps the wall of the short form when a zone is added', () => {
      const graphics = new SectionGraphics({ graphic_defaults: { walls: 'brick' } });
      graphics.zones.push(WallZone.from({ x: 0, entity: { template: 'Ice' } }));
      expect(graphics.getSnakeParams()).toEqual({ graphic_defaults: { walls: { entity: 'brick', regions: [{ x: 0, entity: { template: 'Ice' } }] } } });
    });
  });

  it.each([
    ['nothing', {}], ['empty defaults', { graphic_defaults: {} }], ['an empty entity', { graphic_defaults: { item: {} } }],
    ['definitions and unknown keys', { graphic_elements: [{ name: 'a', ...definition }], sky: 1, graphic_defaults: { boss: 'x', item: { glow: 1 } } }],
    ['defaults that are not an object', { graphic_defaults: 'x' }], ['defaults from a template', { graphic_defaults: { template: 'T' } }],
    ['regions that are not a list', { graphic_defaults: { walls: { regions: { template: 'T' } } } }],
    ['no regions', { graphic_defaults: { walls: { regions: [] } } }]
  ])('saves %s as loaded', (_, appearance) => {
    expect(roundTrip(appearance)).toEqual(appearance);
  });

  it('saves nothing once everything is cleared', () => {
    const graphics = new SectionGraphics({ graphic_defaults: { walls: { entity: { template: 'Ice' }, regions: [{ x: 0, entity: 'a' }] } } });
    graphics.slot({ entity: 'walls', role: 'entity' }).clear();
    graphics.zones = [];
    expect(graphics.getSnakeParams()).toBeNull();
  });

  it('copies without sharing', () => {
    const graphics = new SectionGraphics({ graphic_defaults: { item: 'coin' } });
    const copy = graphics.clone();
    copy.slot({ entity: 'item', role: 'entity' }).clear();
    expect(copy.getSnakeParams()).toBeNull();
    expect(graphics.getSnakeParams()).toEqual({ graphic_defaults: { item: 'coin' } });
  });
});

describe('WallZone', () => {
  it.each([
    ['a column', { x: 0, entity: { template: 'Ice' } }],
    ['ranges with both', { x: { from: 2, to: 5 }, y: { from: 1, to: 3 }, entity: { template: 'Ice' }, on_player_crash: { template: 'Sparks' } }],
    ['open ranges', { x: { from: 2 }, y: { to: 3 }, entity: 'ice' }],
    ['a calculation and unknown keys', { x: { add: ['{{map_x_dimension}}', -1] }, entity: 'ice', note: 1 }],
    ['a range with a calculation', { y: { from: 0, to: { add: ['{{map_y_dimension}}', -1] } }, entity: 'ice' }],
    ['a template', { template: 'Zone' }], ['a value that is not an object', 'x']
  ])('round trips %s', (_, value) => {
    expect(WallZone.from(value).getSnakeParams()).toEqual(value);
  });

  it("is complete with only the game's effect (spec: Zone with only an effect)", () => {
    const value = { x: 0, on_player_crash: { default_graphic: {} } };
    const zone = WallZone.from(value);
    expect(zone.crash.settings).not.toBeNull();
    expect(zone.complete).toBe(true);
    expect(zone.getSnakeParams()).toEqual(value);
  });

  it('is incomplete without a graphic or an effect', () => {
    expect(WallZone.from({ x: 1 }).complete).toBe(false);
    expect(WallZone.from({ x: 1, on_player_crash: 'a' }).complete).toBe(true);
    expect(new SectionGraphics({ graphic_defaults: { walls: { regions: [{ x: 1 }] } } }).incomplete).toBe(true);
  });

  it('tells the cells it covers on a board, and when it is outside', () => {
    const zone = WallZone.from({ x: { from: 8 }, y: { from: 1, to: 30 }, entity: 'a' });
    expect(zone.cellsOn(10, 5)).toEqual({ fromI: 1, toI: 4, fromJ: 8, toJ: 9 });
    expect(zone.outside(10, 5)).toBe(false);
    expect(zone.outside(8, 5)).toBe(true);
    const unknown = WallZone.from({ x: { add: [1, 2] }, entity: 'a' });
    expect(unknown.cellsOn(10, 5)).toBeNull();
    expect(unknown.outside(10, 5)).toBe(false);
  });

  it('covers the whole axis when nothing is written', () => {
    expect(new ZoneRange().within(4)).toEqual({ from: 0, to: 3 });
    expect(new ZoneRange().getSnakeParams()).toBeUndefined();
  });
});

describe('graphics in a section and in an item', () => {
  it('keeps hand-written graphics when another field changes (spec: Adventure with hand-written graphics)', () => {
    const appearance = {
      graphic_elements: [{ name: 'golden', ...definition }],
      graphic_defaults: { item: 'golden', snake: { head: 'golden' }, walls: { entity: 'golden', regions: [{ x: 0, entity: 'golden' }] } }
    };
    for (const section of [new AdventureGlobalParameters(), new MapParameters()]) {
      section.loadConfiguration({ game_speed: 100, appearance });
      expect(section.extra).toEqual({});
      expect(section.graphics.count).toBe(4);
      section.gameSpeed = 200;
      expect(section.getSnakeParams()).toEqual({ game_speed: 200, appearance });
    }
  });

  it('keeps an appearance that comes from a template', () => {
    const section = new MapParameters();
    section.loadConfiguration({ appearance: { template: 'Look' } });
    expect(section.graphics.count).toBe(0);
    expect(section.templated['appearance']).toEqual({ template: 'Look' });
    expect(section.getSnakeParams()).toEqual({ appearance: { template: 'Look' } });
  });

  describe('item', () => {
    function item(configuration: JsonObject): FruitData {
      const fruit = new FruitData();
      fruit.loadConfiguration(configuration);
      return fruit;
    }

    it.each([
      ['a name', 'coin'], ['a definition', definition], ['a template', { template: 'Coin' }],
      ['roles', { entity: { template: 'Coin' }, on_eat: { user_template: 'a' } }], ['unknown keys', { sprite: 'apple' }]
    ])('round trips %s, copied too', (_, graphic) => {
      const fruit = item({ x: 1, y: 2, graphic });
      expect(fruit.templated).toEqual({});
      expect(fruit.extra).toEqual({});
      expect(fruit.getSnakeParams()).toEqual({ x: 1, y: 2, graphic });
      const copy = fruit.clone();
      copy.graphic.slot('on_eat').clear();
      copy.graphic.slot('entity').choose(use('Other'));
      expect(fruit.getSnakeParams()).toEqual({ x: 1, y: 2, graphic });
    });

    it('chooses a graphic and no effect (spec: Golden fruit)', () => {
      const fruit = item({ x: 1, y: 2 });
      fruit.graphic.slot('entity').choose(use('Coin'));
      expect(fruit.getSnakeParams()).toEqual({ x: 1, y: 2, graphic: { entity: { template: 'Coin' } } });
      fruit.graphic.slot('entity').clear();
      expect(fruit.getSnakeParams()).toEqual({ x: 1, y: 2 });
    });
  });
});

describe('usesGraphics', () => {
  it('finds graphics set by a template or a definition, not by a name', () => {
    expect(usesGraphics({ general_configurations: { general: { appearance: { graphic_defaults: { item: 'coin', walls: { regions: [{ x: 0, entity: 'a' }] } } } } } })).toBe(false);
    expect(usesGraphics({ custom_maps: [{ general: { appearance: { graphic_defaults: { item: { entity: { user_template: 'a' } } } } } }] })).toBe(true);
    expect(usesGraphics({ a: { graphic_defaults: { walls: { regions: [{ x: 0, on_player_crash: { template: 'a' } }] } } } })).toBe(true);
    expect(usesGraphics({ fruit_list: [{ graphic: definition }] })).toBe(true);
    expect(usesGraphics({ fruit_list: [{ graphic: 'coin' }], game_speed: { template: 'fast' } })).toBe(false);
  });
});
