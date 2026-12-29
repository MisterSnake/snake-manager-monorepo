# Tasks

> Order of work: `checklist.md` in this change. Branch: `features/themed-menus`.
> Commands run in `snake-manager/`: `npm test`, `npm run lint`, `npm run build`.

## 1. Base

- [x] 1.1 Take "before" screenshots of every page and dialog, and of the nav bar on each, at 1440 and 375 px, outside the repo; verify the list covers the pages in `app.routes.ts` and the templates with `modal-content`
- [x] 1.2 Add the pictures of design D5 to `src/assets/menus/`; verify their sizes against the spec's limits (40 KB, 100 KB for the board) and look at each on a light and a dark background
- [x] 1.3 `menu-art` (design D4); verify with specs: empty `alt`, `width` and `height` set, lazy loading, and that every name in its table has a file
- [x] 1.4 `page-background` at the app's root, removed from the home page (design D2); verify the home page's screenshot is unchanged and the other pages show the background

## 2. Shared look

- [x] 2.1 `theme.css` with the cards of design D3, under `.app-content` and `.modal-content` only (D1, D10); verify that the nav bar's screenshots equal the ones of 1.1
- [x] 2.2 `.sb-btn--sm`, `.sb-btn--red` and the disabled look (design D8); verify each colour's contrast is at least 4.5:1 and the focus is visible with the keyboard
- [x] 2.3 One set of rules for tabs, replacing both copies (design D7); verify that switching tabs works in Global parameters and Map editor and that no `.mypanel` rule remains
- [x] 2.4 Dialogs: the frame, title and buttons in every template with `modal-content`; verify each opens centred over the whole page, also those inside a panel, and closes with Escape as before

## 3. Adventure editor

- [x] 3.1 Adventure list and adventure page: header, accordion headings with pictures (design D6) and Maps List; verify with specs that each heading keeps its title and expanded state
- [x] 3.2 Section menus: picture, title and colour of each (design D5), including the cards in `item-limit`, `enemy-quantities` and `on-die-parameters`; verify with a spec that every menu of a map and of a global section has its picture or icon, and that the existing specs on folding and summaries pass
- [x] 3.3 Board definition first (design D9); verify with specs: the order in a map and in a global section, the snake size still read-only while a snake is drawn, and the enemy quantities still following the board
- [x] 3.4 Board definition's frame and header, low when it is not defined (design D3, D4); verify the board has the same width as before at 1440 px, and drawing walls, the snake, enemies and fruit works
- [x] 3.5 Action bar with the theme's buttons; verify it stays in view while scrolling a long section, and that the zone and parameter menus sit above it

- [x] 3.6 Adventure list as cards, with details only to read, and the editor reading `ready`; verify with specs that the list has no field and that renaming a published adventure keeps it published
- [x] 3.7 Map rows, board header, board tools as visible buttons, fruit list beside the board and Description panel without its two made-up values; verify with the board's behaviour specs and in the browser at both widths that drawing works and the board is not narrowed
- [x] 3.8 Adventure page with its header and four cards instead of the accordion (design D6), replacing the headings of 3.1; verify with specs and at 1915, 1440 and 375 px
- [x] 3.9 Section forms as tiles (design D6b), the home page's picture in the adventure's header and its decorations beside the content of wide screens; verify at 1915, 1440 and 375 px, folded and open, with a map-section template's body
- [x] 3.10 Long forms as blocks (design D6c): item settings, template bodies, actions, strategies, events, Description panel and JSON result; verify at 1915 and 375 px, with a condition, an action and both kinds of strategy added
- [x] 3.11 Night blue, green and gold palette outside the home page (design D6d); verify the texts' contrast, that the home page's computed styles and the nav bar are the same as before, and that no purple is left but the Blight's
- [x] 3.12 Snake size slider up to 10; verify with a spec that it ends there and that a larger saved size is kept
- [x] 3.13 What can be turned on shows it: the pointer and a mark under it on every switch, and the whole header of a board not defined; verify in the browser that a click on the header turns it on, and that one on the header of a defined board does not turn it off
- [x] 3.14 A map's difficulty index as a slider from 0 to 10000; verify with a spec that a larger saved value stretches it and is kept
- [x] 3.15 Board dimensions of a global section with the main fields, under "Game and snake"; verify the order with a spec
- [x] 3.16 Map graphics in a group of its own, "Look"; verify the groups with a spec, and in the browser that no hole is left beside "When the player loses a life" with each menu open
- [x] 3.17 A map's difficulty index starts at the game's default for that map and marks it, or at 10000 without a mark when it is larger; verify with specs
- [x] 3.18 The two ways to make a template of a section, by hand or generated, as two blocks with "or" between them; verify at 1440 and 375 px that both work
- [x] 3.19 "Cancel" while a graphic is being chosen, in the place of "Choose" and below the list; verify with a spec that the graphic stays as it was
- [x] 3.20 Another click on an open adventure of the list closes it; verify with specs, also that the row's buttons do not and that deleting an open one works
- [x] 3.21 The player's "Exit" button before "Back to full screen"; verify with its spec
- [x] 3.22 The device tabs animated each time a map is chosen; verify with a spec, and in the browser that it plays again with another map, not when the panel is shown again, and without movement when reduced motion is preferred

## 4. Template pages

- [x] 4.1 My Templates, user template detail and publishing, with a map-section template's body; verify in the browser at both widths, and that picking a parameter still outlines the fields
- [x] 4.2 Unused Graphics, Public Templates, public template detail and the graphic generator; verify in the browser at both widths, without generating any graphic (it costs money)
- [x] 4.3 Template lists as cards, also on a phone, and the labels and drop-downs in the theme's colours; verify in the browser at both widths that nothing scrolls sideways

## 5. Close

- [x] 5.1 Update `CLAUDE.md` (theme.css and its scope, `menu-art`, the pictures, the shared background, what frames must not use, the board first; "editor pages keep their white background" is no longer true); verify the text matches the code
- [x] 5.2 `npm run lint`, `npm test` and `npm run build` pass, with no new budget warning
- [x] 5.3 "After" screenshots of everything in 1.1, compared with "before": no sideways scrolling at 375 px, nav bar unchanged, and no editor picture requested by the home page
- [ ] 5.4 [user] Walk-through of the look: list, editor, board, a dialog and the template pages, on a computer and a phone

## Workflow follow-up

- Archive the change and sync its specs.
- [user] Merge to `main`; the site deploys on its own.
