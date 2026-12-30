import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

/** The pictures of `src/assets/menus/`, with their size in pixels. */
export const MENU_PICTURES = {
  'adventure': [256, 189],
  'all-devices': [256, 229],
  'board': [960, 596],
  'board-small': [256, 159],
  'desktop': [256, 237],
  'enemy-quantities': [256, 206],
  'events': [256, 244],
  'graphic-effects': [256, 245],
  'graphic-elements': [256, 236],
  'graphic-styles': [256, 218],
  'graphic-walls': [212, 256],
  'graphics': [256, 242],
  'item-limit': [251, 256],
  'item-not-placed': [256, 243],
  'lose-a-life': [256, 220],
  'map': [256, 217],
  'map-generation': [256, 237],
  'mobile': [150, 256],
  'required-fruit': [213, 256],
  'simultaneous-fruit': [256, 224],
  'templates': [256, 241]
} as const satisfies Record<string, readonly [number, number]>;

export type MenuPicture = keyof typeof MENU_PICTURES;

/**
 * The picture beside the title of a menu, a tab or a page. It is decoration: hidden from assistive technology, and in
 * a box of fixed size, so nothing moves when it loads and the title stays when it cannot be loaded.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-menu-art',
  host: { 'aria-hidden': 'true', '[attr.data-art]': 'name()', '[class]': "'menu-art--' + size()" },
  styles: `
    :host {
      --art-width: 3rem;
      --art-height: 3rem;
      display: inline-flex;
      flex: none;
      align-items: center;
      justify-content: center;
      width: var(--art-width);
      height: var(--art-height);
      font-size: calc(var(--art-height) * 0.55);
    }
    :host(.menu-art--page) { --art-width: 5rem; --art-height: 5rem; }
    :host(.menu-art--board-low) { --art-width: 7rem; --art-height: 4.4rem; }
    :host(.menu-art--board) { --art-width: 13rem; --art-height: 8.1rem; }
    img { width: 100%; height: 100%; object-fit: contain; }
    @media (max-width: 767.98px) {
      :host(.menu-art--menu) { --art-width: 2.25rem; --art-height: 2.25rem; }
      :host(.menu-art--page) { --art-width: 3.5rem; --art-height: 3.5rem; }
      :host(.menu-art--board) { --art-width: 7rem; --art-height: 4.4rem; }
    }
  `,
  template: `
    @if (picture(); as picture) {
      <img [src]="picture.src" alt="" loading="lazy" decoding="async" [attr.width]="picture.width" [attr.height]="picture.height"
        [hidden]="failed() === picture.src" (error)="failed.set(picture.src)">
    } @else if (icon() !== null) {
      <span class="fas" [class]="icon()"></span>
    }
  `
})
export class MenuArtComponent {
  readonly name = input<MenuPicture | null>(null);
  /** A Font Awesome icon, for a menu without a picture of its own. */
  readonly icon = input<string | null>(null);
  /** `board` is only for Board definition and Map graphics, and `board-low` for the first while it is not defined. */
  readonly size = input<'menu' | 'page' | 'board' | 'board-low'>('menu');

  /** The file that could not be loaded: its place stays empty, without the browser's mark. */
  readonly failed = signal<string | null>(null);

  readonly picture = computed(() => {
    const name = this.name();
    if (name === null) {
      return null;
    }
    const [width, height] = MENU_PICTURES[name];
    return { src: `assets/menus/${name}.webp`, width, height };
  });
}
