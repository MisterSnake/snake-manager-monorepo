# Cross-repo checklist: graphic styles

End-to-end order of the three changes. Each line points to the detailed tasks.
- **G** = private repo `snake-game` (local folder `../snake-game/Hipersnake 19`), change `engine-graphic-styles`.
- **M1** = this repo, change `map-graphic-styles`.
- **M2** = this repo, change `adjustable-default-graphics`.

Branch in both repos: `features/map-graphic-styles`.

`[user]` = done by the user; Claude gives the steps and waits for confirmation.

**Resuming in a new session:** read this file, find the first unticked box, open the `tasks.md` of the change it names and continue with `/opsx apply <change>` in that repo. Tick the box here and in `tasks.md` when each step is done and verified.

## Decisions of the user
- The colour of the walls is only `base_color` with `color_variation`; only wall zones have a `color` of their own.
- Lights of a sphere accumulate, to imitate strange lighting; they reach eyes and pupils too.
- A separate background uses the exact colour chosen.
- What the author does not touch must look exactly as before.

## Stage 1: engine 1.9.0 (G)
- [ ] 1. Regression net, shading, styles, background and default graphics (G groups 1 to 5)
- [ ] 2. Previews, schema, types and guide (G group 6)
- [ ] 3. [user] Guide read, existing adventures compared (G group 7)

## Stage 2: styles in the editor (M1)
- [ ] 4. Copies of the contract and API (M1 group 1)
- [ ] 5. Model, card, previews and board (M1 groups 2 to 4)
- [ ] 6. [user] Walk-through (M1 tasks 5.3 and 5.4)

## Stage 3: default graphics in the editor (M2)
- [ ] 7. Model, slots, items and zones (M2 groups 1 to 3)
- [ ] 8. [user] Walk-through (M2 task 4.2)

## Stage 4: release
- [ ] 9. [user] Merge G to `main` and check that `/play/engine/snake-engine.js` reports 1.9.0 in production
- [ ] 10. [user] Merge the monorepo changes, API before site
- [ ] 11. [user] In production: play an adventure from before these changes, and one that uses them
