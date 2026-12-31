import { WHOLE_MAP, moved, placeOf, startFraming, zoomed } from './picture-framing';

const BOARD = { width: 3200, height: 2000 };
const WIDE = { width: 3200, height: 1000 };

describe('The framing of a map (spec: Area of the map in the image)', () => {
  it('has the whole board, centered', () => {
    expect(placeOf(BOARD, WHOLE_MAP)).toEqual({ left: 0, top: 0, width: 800, height: 500 });
    expect(placeOf(WIDE, WHOLE_MAP)).toEqual({ left: 0, top: 125, width: 800, height: 250 });
  });

  it('starts whole with a small map and zoomed on the center with a large one (spec: Small map, Large map)', () => {
    expect(startFraming(BOARD, 20)).toEqual(WHOLE_MAP);
    expect(startFraming(BOARD, 40)).toEqual({ zoom: 1.6, x: 0.5, y: 0.5 });
    expect(startFraming(BOARD, 500).zoom).toBe(4);
    expect(startFraming(BOARD, 0)).toEqual(WHOLE_MAP);
  });

  it('stops at the edge, and comes back from there at once (spec: Edge of the map)', () => {
    const corner = moved(BOARD, { ...WHOLE_MAP, zoom: 2 }, 5000, 5000);
    expect(placeOf(BOARD, corner)).toMatchObject({ left: 0, top: 0 });
    expect(placeOf(BOARD, moved(BOARD, corner, -10, 0)).left).toBeCloseTo(-10);
    expect(placeOf(BOARD, moved(BOARD, corner, -5000, -5000))).toMatchObject({ left: -800, top: -500 });
  });

  it('moves only the way in which the board does not fit', () => {
    const place = placeOf(WIDE, moved(WIDE, { ...WHOLE_MAP, zoom: 1.5 }, 50, 50));
    expect(place.left).toBeCloseTo(-150);
    expect(place.top).toBe(62.5);
  });

  it('zooms around a point, which stays where it is', () => {
    const at = { x: 200, y: 100 };
    const before = placeOf(BOARD, WHOLE_MAP);
    const after = placeOf(BOARD, zoomed(BOARD, WHOLE_MAP, 3, at));
    expect((at.x - after.left) / after.width).toBeCloseTo((at.x - before.left) / before.width);
    expect((at.y - after.top) / after.height).toBeCloseTo((at.y - before.top) / before.height);
  });

  it('keeps the zoom between the whole map and 4 times, and is centered again when whole', () => {
    expect(zoomed(BOARD, WHOLE_MAP, 9).zoom).toBe(4);
    expect(zoomed(BOARD, moved(BOARD, { ...WHOLE_MAP, zoom: 2 }, 900, 900), 0.2)).toEqual(WHOLE_MAP);
  });
});
