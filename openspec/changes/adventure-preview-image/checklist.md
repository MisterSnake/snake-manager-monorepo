# Cross-repo checklist: preview image of an adventure

End-to-end order. Each line points to the detailed tasks.
- **G** = private repo `snake-game` (local folder `../snake-game/Hipersnake 19`), change `engine-map-preview`.
- **M** = this repo, change `adventure-preview-image`.

Branch in both repos: `features/adventure-preview-image`.

`[user]` = done by the user; Claude gives the steps and waits for confirmation.

**Resuming in a new session:** read this file, find the first unticked box, open the `tasks.md` of the change it names and continue with `/opsx apply <change>` in that repo. Tick the box here and in `tasks.md` when each step is done and verified.

## Decisions of the user
- The image shows the map the author chooses, or the first one.
- The author generates it; it is required to publish a draft that has none.
- If the map changes afterwards, the panel says so and blocks nothing.
- It is generated inside the Description panel, not in a dialog.
- Up to 5 images per adventure, all stored at 800 x 500 and shown at that size when an adventure is clicked in a list; the ones other than the cover are asked for on that click (2026-12-30).
- Each image can show an area of its map, with a zoom; large maps start zoomed; it works on phones too (2026-12-30).
- The Description panel looks like the other sections of the editor, with a preview image always in view (2026-12-31).

## Stage 1: engine 1.11.0 (G)
- [x] 1. Spike and its decision (G group 1). Nothing else starts before it
- [x] 2. Drawing apart from the game, API function and types (G groups 2 and 3)
- [x] 3. [user] Pictures compared with the game (G group 4)

## Stage 2: API and editor (M)
- [x] 4. API (M groups 1 and 2)
- [x] 5. Contract, panel and lists (M groups 3 to 5)
- [x] 5b. Several images (M group 7)
- [x] 5c. Area of the map (M group 8)
- [x] 5d. Look of the Description panel (M group 9)
- [ ] 6. [user] Walk-through (M group 6)

## Stage 3: release
- [ ] 7. [user] Merge G to `main` and check that `/play/engine/snake-engine.js` reports 1.11.0 in production
- [ ] 8. [user] Merge M: it deploys the API and the site. No step in Azure
- [ ] 9. [user] In production: generate two images, publish a draft, see its card and open it, and check that an adventure published before still shows and plays
