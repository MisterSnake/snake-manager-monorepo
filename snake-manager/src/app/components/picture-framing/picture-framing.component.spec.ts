import { TestBed } from '@angular/core/testing';
import { Framing, WHOLE_MAP, placeOf } from '../../engine/picture-framing';
import { PictureFramingComponent } from './picture-framing.component';

describe('PictureFramingComponent (spec: Area of the map in the image)', () => {
  const board = document.createElement('canvas');
  board.width = 3200;
  board.height = 2000;

  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ fillRect() { /* nothing */ }, drawImage() { /* nothing */ } } as unknown as null);
    HTMLCanvasElement.prototype.setPointerCapture = () => { /* jsdom has none */ };
  });
  afterEach(() => vi.restoreAllMocks());

  /** The image is on the page at half its size. */
  function open(framing: Framing) {
    const fixture = TestBed.createComponent(PictureFramingComponent);
    fixture.componentRef.setInput('board', board);
    fixture.componentRef.setInput('framing', framing);
    fixture.detectChanges();
    const canvas = (fixture.nativeElement as HTMLElement).querySelector('canvas')!;
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 250));
    const send = (event: Event) => {
      canvas.dispatchEvent(event);
      fixture.detectChanges();
      return event;
    };
    return {
      fixture, canvas,
      framing: () => fixture.componentInstance.framing(),
      place: () => placeOf(board, fixture.componentInstance.framing()),
      pointer: (type: string, clientX: number, clientY: number, pointerId = 1) =>
        send(new PointerEvent(`pointer${type}`, { pointerId, clientX, clientY, button: type === 'move' ? -1 : 0 })),
      key: (key: string) => send(new KeyboardEvent('keydown', { key, cancelable: true })),
      wheel: (deltaY: number, ctrlKey = false) => {
        // jsdom's WheelEvent drops these
        const event = Object.assign(new Event('wheel', { cancelable: true }), { ctrlKey, deltaY, deltaMode: 0, clientX: 200, clientY: 125 });
        return send(event);
      }
    };
  }

  it('has its size before it is drawn, because setting it erases the drawing', () => {
    const sizes: number[][] = [];
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockImplementation(function (this: HTMLCanvasElement) {
      sizes.push([this.width, this.height]);
      return { fillRect() { /* nothing */ }, drawImage() { /* nothing */ } } as unknown as null;
    } as never);
    open(WHOLE_MAP);
    expect(sizes).toEqual([[800, 500]]);
  });

  it('moves with the mouse or one finger, as far as it goes on the page, until released', () => {
    const { pointer, place } = open({ ...WHOLE_MAP, zoom: 2 });
    pointer('move', 10, 10);
    expect(place().left).toBe(-400);
    pointer('down', 100, 100);
    pointer('move', 120, 90);
    expect(place().left).toBeCloseTo(-360);
    expect(place().top).toBeCloseTo(-270);
    pointer('up', 120, 90);
    pointer('move', 200, 200);
    expect(place().left).toBeCloseTo(-360);
  });

  it('zooms and moves with two fingers, and goes on with one (spec: On a phone)', () => {
    const { pointer, place, framing } = open(WHOLE_MAP);
    pointer('down', 150, 125, 1);
    pointer('down', 250, 125, 2);
    pointer('move', 100, 125, 1);
    pointer('move', 300, 125, 2);
    expect(framing().zoom).toBeCloseTo(2);
    expect(place().left).toBeCloseTo(-400);
    pointer('cancel', 100, 125, 1);
    pointer('move', 310, 125, 2);
    expect(framing().zoom).toBeCloseTo(2);
    expect(place().left).toBeCloseTo(-380);
  });

  it('leaves one finger to the page while the map is whole (spec: Scrolling a phone over the image)', () => {
    const { fixture, canvas } = open(WHOLE_MAP);
    expect(canvas.classList).not.toContain('zoomed');
    fixture.componentRef.setInput('framing', { ...WHOLE_MAP, zoom: 1.5 });
    fixture.detectChanges();
    expect(canvas.classList).toContain('zoomed');
  });

  it('zooms with the wheel, which scrolls the page where the zoom ends (spec: Wheel of the mouse)', () => {
    const { wheel, framing } = open(WHOLE_MAP);
    expect(wheel(100).defaultPrevented).toBe(false);
    expect(framing()).toEqual(WHOLE_MAP);
    expect(wheel(-100).defaultPrevented).toBe(true);
    expect(framing().zoom).toBeCloseTo(1.28);
    for (let i = 0; i < 10; i++) {
      wheel(-100);
    }
    expect(framing().zoom).toBe(4);
    expect(wheel(-100).defaultPrevented).toBe(false);
    // the page would be zoomed
    expect(wheel(-100, true).defaultPrevented).toBe(true);
  });

  it('moves and zooms with the keyboard, and leaves the other keys', () => {
    const { key, place, framing } = open({ ...WHOLE_MAP, zoom: 2 });
    key('ArrowRight');
    key('ArrowDown');
    expect(place().left).toBeCloseTo(-440);
    expect(place().top).toBeCloseTo(-290);
    key('+');
    expect(framing().zoom).toBeCloseTo(2.2);
    key('-');
    expect(framing().zoom).toBeCloseTo(2);
    expect(key('Tab').defaultPrevented).toBe(false);
  });

  it('does nothing while disabled', () => {
    const { fixture, pointer, key, framing } = open({ ...WHOLE_MAP, zoom: 2 });
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    pointer('down', 100, 100);
    pointer('move', 150, 100);
    key('ArrowLeft');
    expect(framing()).toEqual({ ...WHOLE_MAP, zoom: 2 });
  });
});
