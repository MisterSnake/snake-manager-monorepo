import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The cube's silhouette: a hexagon with rounded corners (radius 2.6 along each edge). */
const BLOCK_OUTLINE =
  'M18.33 4.76L26.07 8.64Q28.4 9.8 28.4 12.4L28.4 19.6Q28.4 22.2 26.07 23.36L18.33 27.24Q16 28.4 13.67 27.24' +
  'L5.93 23.36Q3.6 22.2 3.6 19.6L3.6 12.4Q3.6 9.8 5.93 8.64L13.67 4.76Q16 3.6 18.33 4.76z';

/**
 * Hidden SVG sprite with the shapes the home page's decorations reuse through
 * `<svg><use href="#sb-..."/></svg>`. Placed once on the page; replace a `<symbol>` to change
 * that shape everywhere. `sb-apple` and `sb-blob` show final art (`assets/*.webp`);
 * `sb-block` paints with `currentColor`, so set `color` on the using `<svg>`.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-sb-sprites',
  template: `
    <svg class="sprites" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="sb-g-block-top" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity=".6"/>
          <stop offset="1" stop-color="#fff" stop-opacity=".2"/>
        </linearGradient>
        <linearGradient id="sb-g-block-left" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity=".12"/>
          <stop offset="1" stop-color="#000" stop-opacity=".06"/>
        </linearGradient>
        <linearGradient id="sb-g-block-right" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#000" stop-opacity=".14"/>
          <stop offset="1" stop-color="#000" stop-opacity=".32"/>
        </linearGradient>
        <linearGradient id="sb-g-sparkle" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffe9a0"/>
          <stop offset="1" stop-color="#f2b232"/>
        </linearGradient>
      </defs>

      <symbol id="sb-apple" viewBox="0 0 100 100">
        <image href="assets/apple.webp" width="100" height="100"/>
      </symbol>

      <symbol id="sb-blob" viewBox="0 0 100 100">
        <image href="assets/blight.webp" width="100" height="100"/>
      </symbol>

      <symbol id="sb-sparkle" viewBox="0 0 32 32">
        <path d="M16 2.5c1.1 7.2 6.3 12.4 13.5 13.5-7.2 1.1-12.4 6.3-13.5 13.5-1.1-7.2-6.3-12.4-13.5-13.5 7.2-1.1 12.4-6.3 13.5-13.5z"
              fill="url(#sb-g-sparkle)" stroke="#b97a1e" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M14.6 9.5c.5 2.2 1.4 3.8 2.8 5" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>
      </symbol>

      <!--
        A glossy jelly cube: graded faces clipped to a rounded outline, light bevel edges and a gloss spot.
        Edges are a darker shade of the cube's own colour (currentColor under translucent black), never black.
      -->
      <symbol id="sb-block" viewBox="0 0 32 32">
        <clipPath id="sb-c-block">
          <path d="${BLOCK_OUTLINE}"/>
        </clipPath>
        <g stroke-linejoin="round" clip-path="url(#sb-c-block)">
          <path d="M16 3.6 28.4 9.8 16 16 3.6 9.8z" fill="currentColor"/>
          <path d="M16 3.6 28.4 9.8 16 16 3.6 9.8z" fill="url(#sb-g-block-top)"/>
          <path d="M3.6 9.8 16 16v12.4L3.6 22.2z" fill="currentColor"/>
          <path d="M3.6 9.8 16 16v12.4L3.6 22.2z" fill="url(#sb-g-block-left)"/>
          <path d="M28.4 9.8 16 16v12.4l12.4-6.2z" fill="currentColor"/>
          <path d="M28.4 9.8 16 16v12.4l12.4-6.2z" fill="url(#sb-g-block-right)"/>
          <!-- Bevel highlights along the top face's front edges and the left face. -->
          <path d="M5.6 10.3 16 15.3l10.4-5" fill="none" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".6"/>
          <path d="M5.2 12.2v8.6" fill="none" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".45"/>
          <!-- Gloss spot on the top face. -->
          <ellipse cx="12.6" cy="8.4" rx="3.4" ry="1.3" transform="rotate(-24 12.6 8.4)" fill="#fff" opacity=".7"/>
          <circle cx="17.6" cy="6.6" r=".8" fill="#fff" opacity=".6"/>
          <!-- Inner edges. -->
          <path d="M3.6 9.8 16 16l12.4-6.2M16 16v12.4" fill="none" stroke="#000" stroke-width=".9" opacity=".16"/>
        </g>
        <!-- Outline. -->
        <path d="${BLOCK_OUTLINE}" fill="none" stroke="currentColor" stroke-width="1.5"/>
        <path d="${BLOCK_OUTLINE}" fill="none" stroke="#000" stroke-width="1.5" opacity=".38"/>
      </symbol>
    </svg>
  `,
  styles: `
    .sprites {
      position: absolute;
      width: 0;
      height: 0;
      overflow: hidden;
    }
  `,
})
export class SbSpritesComponent {}
