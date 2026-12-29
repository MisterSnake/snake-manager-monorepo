# Tasks

> Order of work: `checklist.md` in this change. Branch: `features/themed-menus`.
> Commands run in `snake-manager/`: `npm test`, `npm run lint`, `npm run build`.

## 1. Base

- [ ] 1.1 Take "before" screenshots of every page and dialog, and of the nav bar on each, at 1440 and 375 px, outside the repo; verify the list covers the pages in `app.routes.ts` and the templates with `modal-content`
- [ ] 1.2 Add the pictures of design D5 to `src/assets/menus/`; verify their sizes against the spec's limits (40 KB, 100 KB for the board) and look at each on a light and a dark background
- [ ] 1.3 `menu-art` (design D4); verify with specs: empty `alt`, `width` and `height` set, lazy loading, and that every name in its table has a file
- [ ] 1.4 `page-background` at the app's root, removed from the home page (design D2); verify the home page's screenshot is unchanged and the other pages show the background

## 2. Shared look

- [ ] 2.1 `theme.css` with the cards of design D3, under `.app-content` and `.modal-content` only (D1, D10); verify that the nav bar's screenshots equal the ones of 1.1
- [ ] 2.2 `.sb-btn--sm`, `.sb-btn--red` and the disabled look (design D8); verify each colour's contrast is at least 4.5:1 and the focus is visible with the keyboard
- [ ] 2.3 One set of rules for tabs, replacing both copies (design D7); verify that switching tabs works in Global parameters and Map editor and that no `.mypanel` rule remains
- [ ] 2.4 Dialogs: the frame, title and buttons in every template with `modal-content`; verify each opens centred over the whole page, also those inside a panel, and closes with Escape as before

## 3. Adventure editor

- [ ] 3.1 Adventure list and adventure page: header, accordion headings with pictures (design D6) and Maps List; verify with specs that each heading keeps its title and expanded state
- [ ] 3.2 Section menus: picture, title and colour of each (design D5), including the cards in `item-limit`, `enemy-quantities` and `on-die-parameters`; verify with a spec that every menu of a map and of a global section has its picture or icon, and that the existing specs on folding and summaries pass
- [ ] 3.3 Board definition first (design D9); verify with specs: the order in a map and in a global section, the snake size still read-only while a snake is drawn, and the enemy quantities still following the board
- [ ] 3.4 Board definition's frame and header, low when it is not defined (design D3, D4); verify the board has the same width as before at 1440 px, and drawing walls, the snake, enemies and fruit works
- [ ] 3.5 Action bar with the theme's buttons; verify it stays in view while scrolling a long section, and that the zone and parameter menus sit above it

## 4. Template pages

- [ ] 4.1 My Templates, user template detail and publishing, with a map-section template's body; verify in the browser at both widths, and that picking a parameter still outlines the fields
- [ ] 4.2 Unused Graphics, Public Templates, public template detail and the graphic generator; verify in the browser at both widths, without generating any graphic (it costs money)

## 5. Close

- [ ] 5.1 Update `CLAUDE.md` (theme.css and its scope, `menu-art`, the pictures, the shared background, what frames must not use, the board first; "editor pages keep their white background" is no longer true); verify the text matches the code
- [ ] 5.2 `npm run lint`, `npm test` and `npm run build` pass, with no new budget warning
- [ ] 5.3 "After" screenshots of everything in 1.1, compared with "before": no sideways scrolling at 375 px, nav bar unchanged, and no editor picture requested by the home page
- [ ] 5.4 [user] Walk-through of the look: list, editor, board, a dialog and the template pages, on a computer and a phone

## Workflow follow-up

- Archive the change and sync its specs.
- [user] Merge to `main`; the site deploys on its own.
