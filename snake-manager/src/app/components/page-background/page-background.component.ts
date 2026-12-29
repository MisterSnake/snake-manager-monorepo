import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The pastel background of every page: a gradient and translucent angular shapes, fixed behind the content. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-page-background',
  host: { 'aria-hidden': 'true' },
  styles: `
    /* fixed to the window, so the shapes keep their size however long the page is */
    :host {
      position: fixed;
      inset: 0;
      z-index: -1;
      pointer-events: none;
      background:
        radial-gradient(ellipse 30% 45% at 40% 38%, #fff4d2 0%, rgba(255, 244, 210, 0) 100%),
        radial-gradient(ellipse 25% 40% at 57% 8%, #fde2c6 0%, rgba(253, 226, 198, 0) 100%),
        radial-gradient(ellipse 30% 40% at 82% 50%, #e6d2ef 0%, rgba(230, 210, 239, 0) 100%),
        radial-gradient(ellipse 35% 45% at 100% 90%, #fbcadb 0%, rgba(251, 202, 219, 0) 100%),
        radial-gradient(ellipse 35% 35% at 38% 100%, #d2e4ec 0%, rgba(210, 228, 236, 0) 100%),
        radial-gradient(ellipse 30% 60% at 0% 60%, #b8ecd9 0%, rgba(184, 236, 217, 0) 100%),
        linear-gradient(90deg, #c2f1dc 0%, #dcf1d8 22%, #fbf0d6 42%, #f9dccf 62%, #f2d2e2 80%, #e9d6f0 100%);
    }
    /* only where there is room beside the content; the home page has its own */
    img { position: absolute; display: none; height: auto; }
    @media (min-width: 1700px) { img { display: block; } }
    svg { display: block; width: 100%; height: 100%; }
  `,
  template: `
    <svg viewBox="0 0 2576 1449" preserveAspectRatio="xMidYMid slice" focusable="false">
      <g fill="#fff">
        <polygon points="0,93 733,242 519,582 205,400 0,225" fill-opacity=".38"/>
        <polygon points="519,0 628,0 565,293 388,354" fill-opacity=".42"/>
        <polygon points="220,371 585,470 519,582 86,819" fill-opacity=".3"/>
        <polygon points="0,480 35,466 130,670 0,735" fill-opacity=".22"/>
        <polygon points="519,582 1290,725 993,1208 585,1030" fill-opacity=".12"/>
        <polygon points="139,963 993,1208 380,1449 335,1449" fill-opacity=".42"/>
        <polygon points="985,290 1435,222 1285,725" fill-opacity=".18"/>
        <polygon points="1398,215 1820,0 1945,345" fill-opacity=".16"/>
        <polygon points="1612,321 2268,156 2517,807 2110,676" fill-opacity=".38"/>
        <polygon points="2006,374 2290,0 2576,0 2576,280 2233,487" fill-opacity=".42"/>
        <polygon points="1975,852 2436,1036 1890,1449 1650,1449" fill="#fff6ea" fill-opacity=".55"/>
        <polygon points="2098,1020 2361,914 2371,1192 2205,1165" fill="#fff6e4" fill-opacity=".5"/>
        <polygon points="2120,1198 2576,1145 2576,1449 2050,1449" fill-opacity=".3"/>
      </g>
    </svg>
    <div class="critters">
      <img src="assets/apple.webp" alt="" loading="lazy" style="left: 5%; top: 22%; width: 3.2rem">
      <img src="assets/blight.webp" alt="" loading="lazy" style="left: 8.5%; top: 58%; width: 4rem">
      <img src="assets/apple.webp" alt="" loading="lazy" style="left: 3%; top: 84%; width: 2.4rem">
      <img src="assets/blight.webp" alt="" loading="lazy" style="right: 4%; top: 18%; width: 4.4rem">
      <img src="assets/apple.webp" alt="" loading="lazy" style="right: 8%; top: 52%; width: 3rem">
      <img src="assets/blight.webp" alt="" loading="lazy" style="right: 3.5%; top: 80%; width: 2.8rem">
    </div>
  `
})
export class PageBackgroundComponent {}
