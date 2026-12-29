# Design

## Context

See `proposal.md` for the motivation. What shapes the approach:

- The theme tokens (`--sb-*`) and `.sb-btn` are global in `styles.css`; the background, the feature cards and the pastel cards live in the home page's and published list's own CSS.
- Cards, tabs, accordion and dialogs are Bootstrap / ngx-bootstrap markup. Specs select `.card-header`, `.card-body`, `.card-summary`, `.card-footer` and `.tablinks`.
- Several dialogs are declared inside the accordion's panels, and `section-actions` and two menus are `position: sticky` inside a section.
- `anyComponentStyle` budget: warning at 6 kB, error at 10 kB.

## Goals / Non-Goals

**Goals:** one place for the shared look; the same DOM hooks for specs; no change in what a control does.

**Non-Goals:** dark mode, animations, new texts or fields, redrawing the board's cells and tools, restyling the game player.

## Decisions

### D1. Theme by class, over Bootstrap's markup
A new global `src/theme.css` (added to `styles` in `angular.json`) holds the shared rules. They apply only under `.app-content` (pages) and `.modal-content` (dialogs); `graphic-generator`, which is at the app's root, is covered by the second. The nav bar is outside both, so it cannot be reached. Rules set Bootstrap's own variables (`--bs-card-*`, `--bs-modal-*`, `--bs-accordion-*`) where there is one.
- *Alternative:* new card components. Rejected: about 20 templates and their specs would change for a visual result.
- *Alternative:* overriding `--bs-*` in `:root`. Rejected: it reaches the nav bar and the player.

### D2. One background for the site
The home page's `.bg` and its SVG shapes move to `components/page-background/`, placed once in `app.component.html`: `position: fixed; z-index: -1`, no pointer events. The home page drops its copy and keeps its decorations. Editor pages get no decorations, which would sit behind dense forms.

### D3. Two levels of card
- **Ordinary menu** (`.sb-menu` with `--green` or `--purple`): the published list's card, meaning a thin outline, a pastel band and a light inside. The colour is fixed per menu, not by position (`nth-child`), because some menus are conditional; neighbours in the table of D5 alternate.
- **Board definition** (`.sb-menu--hero`): the feature card's layers (dark line, glossy golden band, purple header panel), with a light body for the tools and the board. No other element uses it.
- Nested cards (a zone, a template of the library, help panels) stay plain and light: a frame inside a frame inside a frame is noise.

### D4. `menu-art`
`components/menu-art/` draws a picture from a `name` input: `<img alt="" loading="lazy" decoding="async">` with its `width` and `height` from one table, in a box of fixed size, so nothing moves when it loads. `loading="lazy"` keeps pictures of closed panels from being downloaded. Sizes: 48 px in headers and tabs (36 px on phones), 80 px in page headers, and up to 320 px wide in the board's header (112 px when it is not defined or on phones).

### D5. Pictures
From the author's source files (outside the repo): cropped to their opaque area (alpha above 16), scaled to fit 256 px (960 px for the board), WebP quality 85, transparency kept. Measured: 4 to 36 KB each, 277 KB for the 15 small ones, 78 KB for the board. The files get correct names, in `src/assets/menus/`.

| Source | Asset | Used by | Colour |
|---|---|---|---|
| `adventure` | `adventure.webp` | Adventures List, adventure header, Description | green |
| `all_devices` | `all-devices.webp` | Global parameters, General tabs | purple |
| `map` | `map.webp` | Map editor, Maps List | green |
| `desktop`, `mobile` | same names | device tabs | - |
| `board` | `board.webp` | Board definition | hero |
| `required_fruits` | `required-fruit.webp` | Fruit required | green |
| `simulateaneous_fuits` | `simultaneous-fruit.webp` | Simultaneous fruit | purple |
| `item_quantitites` | `item-limit.webp` | Item limit | green |
| `enemy_quantitites` | `enemy-quantities.webp` | Enemy Quantities | purple |
| `board` | `board-small.webp` (256 px) | Board dimensions | green |
| `graphics` | `graphics.webp` | Map graphics | purple |
| `lose_a_life` | `lose-a-life.webp` | When the player loses a life | green |
| `automatic_map_generation` | `map-generation.webp` | Automatic Map Generation | purple |
| `item_cannot_be_placed` | `item-not-placed.webp` | When an item cannot be placed | green |
| `events` | `events.webp` | Events | purple |
| `templates` | `templates.webp` | Templates defined here, Map profile template, My Templates | green |

JSON result uses a Font Awesome icon in the same box. Unused Graphics and Public Templates use `graphics.webp` and `templates.webp`. In a global section two neighbours may share a colour; that is accepted.

### D6. Accordion headings
`edit-adventure` replaces `heading="…"` with ngx-bootstrap's `accordion-heading` slot to hold the picture and the title. The heading stays a button with its expanded state.

### D7. Tabs
The `.tab` / `.tablinks` CSS is duplicated in `edit-adventure` and `map-editor`. Both copies go, replaced by one set of rules in `theme.css`; the class names stay. The unused `.mypanel` rules go with them.

### D8. Buttons
`.sb-btn--sm` is the compact size (no halo, normal case, smaller text and height). Which button gets what:
- `.sb-btn` (green or purple): the main action of a page or header (Play, Create Adventure, Create Map, Create Template).
- `.sb-btn--sm`: Test, Save Changes, Cancel and the dialogs' buttons, with a new `--red` for deleting and discarding. A disabled look is added, which `.sb-btn` does not have.
- Every other button keeps its Bootstrap classes, with the theme's radius and colours: rows of a form, `drop-down-button` (its colours name the board's tools), badges.

`.play-button` and `.rotate-notice` keep their rules.

### D9. Board first
`app-board` and its kept-value badges move in `section-parameters.component.html` to after the public template alerts and before the main fields. `app-animated-walls-notice` moves with it, as it is about the drawn board. The bindings (`eventActivate`, `snakeLength`) and the form do not change. The board already scrolls into view when a wall zone is going to be marked, so the longer distance to Map graphics needs nothing new.

### D10. What the frames must not use
Inside a page's panels: no `backdrop-filter`, `filter`, `transform`, `perspective` or `will-change` on an element that contains a dialog (it would become the containing block of `position: fixed`, and the dialog would open inside the panel), and no `overflow: hidden` around a section (the action bar would stop sticking). Rounded corners are set on the header and the body instead of being clipped. The home page's glass panel stays only there.

## Risks / Trade-offs

- [A long board pushes the other fields down] → accepted by the author; the header is low when the board is not defined.
- [Global rules reach something unforeseen under `.app-content`] → screenshots of every page and dialog before and after, at two widths.
- [The nav bar changes by accident] → a before/after comparison of its pixels on the same pages.
- [White text on the golden or pastel colours is hard to read] → measured contrast for each colour pair, once the final colours are set.
- [CSS grows the initial bundle] → `npm run build` must give no new budget warning.

## Migration Plan

The site deploys on its own after the merge. To go back, revert the merge: no data changes.
