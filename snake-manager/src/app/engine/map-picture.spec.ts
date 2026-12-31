import { PICTURE_MAX_BYTES, drawMap, encodePicture, pictureFile } from './map-picture';
import { WHOLE_MAP } from './picture-framing';

describe('The picture of a map', () => {
  afterEach(() => vi.restoreAllMocks());

  /** A browser that makes these types, with files of these sizes by quality. */
  function browser(types: string[], size: (type: string, quality: number) => number = () => 1000) {
    const asked: [string, number][] = [];
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done, type = '', quality = 1) => {
      asked.push([type, quality]);
      const given = types.includes(type) ? type : 'image/png';
      done(new Blob([new Uint8Array(size(given, quality as number))], { type: given }));
    });
    return asked;
  }
  const canvas = () => document.createElement('canvas');

  it('is a WebP', async () => {
    const asked = browser(['image/webp', 'image/jpeg']);
    expect((await encodePicture(canvas())).type).toBe('image/webp');
    expect(asked).toEqual([['image/webp', 0.8]]);
  });

  it('is a JPEG in a browser that does not make WebP (spec: Browser that does not make WebP)', async () => {
    const asked = browser(['image/jpeg'], type => type === 'image/png' ? 500_000 : 1000);
    expect((await encodePicture(canvas())).type).toBe('image/jpeg');
    expect(asked).toEqual([['image/webp', 0.8], ['image/jpeg', 0.8]]);
  });

  it('loses quality until it fits (spec: Board with much detail)', async () => {
    for (const type of ['image/webp', 'image/jpeg']) {
      const asked = browser([type], (_, quality) => quality > 0.55 ? PICTURE_MAX_BYTES + 1 : PICTURE_MAX_BYTES);
      const file = await encodePicture(canvas());
      expect([file.type, file.size]).toEqual([type, PICTURE_MAX_BYTES]);
      expect(asked.filter(([asked]) => asked === type).map(([, quality]) => quality)).toEqual([0.8, 0.7, 0.6, 0.5]);
      vi.restoreAllMocks();
    }
  });

  it('fails when nothing fits, or the browser makes neither', async () => {
    browser(['image/webp'], () => PICTURE_MAX_BYTES + 1);
    await expect(encodePicture(canvas())).rejects.toThrow('too large');
    vi.restoreAllMocks();
    browser([]);
    await expect(encodePicture(canvas())).rejects.toThrow('cannot make');
    vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementation(done => done(null));
    await expect(encodePicture(canvas())).rejects.toThrow('cannot make');
  });

  it('has the whole board, centered in 800 x 500 over dark blue', async () => {
    browser(['image/webp']);
    const context = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as null);
    const configuration = { custom_maps: [] };
    const draw = vi.fn((board: HTMLCanvasElement) => {
      board.width = 2000;
      board.height = 2000;
    });
    const board = drawMap(draw, configuration, 3);
    expect(draw).toHaveBeenCalledExactlyOnceWith(board, configuration, { mapa: 3, dispositivo: 'desktop', ancho: 3200, alto: 2000 });
    await pictureFile(board, WHOLE_MAP);
    expect(context.fillStyle).toBe('#0f1b38');
    expect(context.fillRect).toHaveBeenCalledWith(0, 0, 800, 500);
    expect(context.drawImage).toHaveBeenCalledExactlyOnceWith(board, 150, 0, 500, 500);
  });

  it('is drawn smaller on a touch device, to spare its memory', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: coarse)' }));
    const draw = vi.fn();
    drawMap(draw, {}, 1);
    vi.unstubAllGlobals();
    expect(draw.mock.calls[0][2]).toMatchObject({ ancho: 2400, alto: 1500 });
  });

  it('fails when the engine cannot draw the map', () => {
    expect(() => drawMap(() => { throw new Error('no'); }, {}, 1)).toThrow('no');
  });
});
