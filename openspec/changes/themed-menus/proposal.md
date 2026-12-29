# Proposal

## Why

The home page has the "Snake vs. Blight" look, but every other page still uses plain Bootstrap on a white background, so the site looks like two different products. In the editor all menus also look alike, and the board, the main part of a map, is below six other blocks.

## What Changes

- Every page (adventure list, adventure editor, My Templates, Unused Graphics, Public Templates and their detail pages) and every dialog takes the home page's look: pastel background, framed cards, display font in titles and chunky buttons. The navigation bar does not change.
- The editor's menus get an illustration beside their title. The 16 new pictures are cropped and reduced to WebP, like the existing art.
- Board definition becomes the first block of a map section, after the profile and the warnings, and is the only menu with the thick golden frame and a large illustration.
- Ordinary menus use a lighter mint or lilac frame, so the board stands out. Which menus fold and which have a switch does not change.

Only the look and the board's place change: no field, saved data, API or engine change.

## Capabilities

### New Capabilities
- `site-theme`: the look shared by all pages and dialogs, the menus' illustrations, and what must stay readable and usable with it.

### Modified Capabilities
- `game-parameters`: the order of the section editor puts the board definition before the main fields.
- `adventure-editor`: Board definition stands out from the other menus.

## Impact

- `snake-manager/` only: `styles.css`, the templates and styles of the pages, cards and dialogs, the home page (its background becomes shared), and new files in `src/assets/`.
- No new dependency, no CSP change (the pictures are same-origin), no API or engine release.
- The site downloads up to about 355 KB of new pictures, only when a page shows them.
