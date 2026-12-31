import { ChangeDetectionStrategy, Component, ElementRef, effect, input, model, viewChild } from '@angular/core';
import { PICTURE_HEIGHT, PICTURE_WIDTH, drawPicture } from '../../engine/map-picture';
import { Framing, moved, zoomed } from '../../engine/picture-framing';

interface Point {
  x: number;
  y: number;
}

/** Pixels of a line, in which some browsers count the wheel. */
const LINE = 30;
const KEY_STEP = 40;
const KEY_MOVES: Partial<Record<string, readonly [number, number]>> = {
  ArrowLeft: [KEY_STEP, 0], ArrowRight: [-KEY_STEP, 0], ArrowUp: [0, KEY_STEP], ArrowDown: [0, -KEY_STEP]
};

/**
 * The area of a drawn map that an image shows, at the size of the image: what is seen is what is stored. It is moved
 * with the mouse, one finger or the arrows, and zoomed with two fingers, the wheel, or + and -.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-picture-framing',
  template: `
    <!-- a size that is bound is set after the first drawing, and erases it -->
    <canvas #canvas class="picture" width="800" height="500" tabindex="0" role="application"
      aria-label="The new image. Move the map with the arrow keys and zoom with plus and minus."
      [class.zoomed]="framing().zoom > 1" [class.disabled]="disabled()"
      (pointerdown)="press($event)" (pointermove)="move($event)" (pointerup)="release($event)" (pointercancel)="release($event)"
      (wheel)="wheel($event)" (keydown)="key($event)"></canvas>`,
  styleUrls: ['./picture-framing.component.css']
})
export class PictureFramingComponent {
  /** The drawing of the whole map. */
  readonly board = input.required<HTMLCanvasElement>();
  readonly framing = model.required<Framing>();
  readonly disabled = input(false);

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  /** The fingers on the image, or the pressed mouse, by pointer. */
  private readonly pointers = new Map<number, Point>();

  constructor() {
    effect(() => drawPicture(this.canvas().nativeElement, this.board(), this.framing()));
  }

  press(event: PointerEvent): void {
    if (!this.disabled() && event.button === 0) {
      this.pointers.set(event.pointerId, this.pointOf(event));
      this.canvas().nativeElement.setPointerCapture(event.pointerId);
    }
  }

  move(event: PointerEvent): void {
    if (this.disabled() || !this.pointers.has(event.pointerId)) {
      return;
    }
    const before = this.grip();
    this.pointers.set(event.pointerId, this.pointOf(event));
    const after = this.grip();
    this.framing.update(framing => {
      // the zoom first: the whole map has nowhere to move
      const placed = before.spread > 0 ? zoomed(this.board(), framing, framing.zoom * after.spread / before.spread, before) : framing;
      return moved(this.board(), placed, after.x - before.x, after.y - before.y);
    });
  }

  release(event: PointerEvent): void {
    this.pointers.delete(event.pointerId);
  }

  /** Zooms at the pointer. Where the zoom ends the wheel scrolls the page, except with Ctrl (a trackpad's pinch), which would zoom it. */
  wheel(event: WheelEvent): void {
    const { zoom } = this.framing();
    if (!this.disabled()) {
      const pixels = event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : LINE);
      const step = Math.exp(-Math.max(-50, Math.min(50, pixels)) / 200);
      this.framing.update(framing => zoomed(this.board(), framing, framing.zoom * step, this.pointOf(event)));
    }
    if (event.ctrlKey || this.framing().zoom !== zoom) {
      event.preventDefault();
    }
  }

  key(event: KeyboardEvent): void {
    const step = KEY_MOVES[event.key];
    const zoom = event.key === '+' || event.key === '=' ? 0.2 : event.key === '-' ? -0.2 : 0;
    if (this.disabled() || event.ctrlKey || event.metaKey || event.altKey || (step === undefined && zoom === 0)) {
      return;
    }
    event.preventDefault();
    this.framing.update(framing => step === undefined ? zoomed(this.board(), framing, framing.zoom + zoom) : moved(this.board(), framing, ...step));
  }

  /** The middle of the fingers, and how far apart the first two are. */
  private grip(): Point & { spread: number } {
    const [first, second = first] = this.pointers.values();
    return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2, spread: Math.hypot(first.x - second.x, first.y - second.y) };
  }

  /** In pixels of the image, which the page shows at another size. */
  private pointOf({ clientX, clientY }: MouseEvent): Point {
    const { left, top, width, height } = this.canvas().nativeElement.getBoundingClientRect();
    return { x: (clientX - left) * PICTURE_WIDTH / width, y: (clientY - top) * PICTURE_HEIGHT / height };
  }
}
