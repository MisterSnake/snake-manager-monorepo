# Cross-repo checklist: colour formulas

End-to-end order of the three changes. Each line points to the detailed tasks.
- **G** = private repo `snake-game` (local folder `../snake-game/Hipersnake 19`), change `engine-color-formulas`.
- **M1** = this repo, change `color-formulas`.
- **M2** = this repo, change `map-color-formulas`.

Branch in both repos: `features/color-formulas`.

`[user]` = done by the user; Claude gives the steps and waits for confirmation.

**Resuming in a new session:** read this file, find the first unticked box, open the `tasks.md` of the change it names and continue with `/opsx apply <change>` in that repo. Tick the box here and in `tasks.md` when each step is done and verified.

## Decisions of the user (2026-12-30)
- Formulas go in the parameters of graphics, in the styles and the game's own graphics, and in the colours of the map and its background.
- The colour generated for a cell always starts from the map's colour, and is one per wall.
- Custom walls share a palette of up to 32 colours per map, so that any number of walls works. The game's own walls keep a colour each.
- A default wall whose formula uses the generated colour is not varied again.
- Amounts take calculations. Outside graphics a colour does not depend on time or chance.
- Outside walls the generated colour is not offered; the game uses the map's colour.
- What the author does not touch must look exactly as before.

## Stage 1: engine 1.10.0 (G)
- [ ] 1. Operations, formulas in settings and generated colour (G groups 1 to 3)
- [ ] 2. API, schema, types and guide (G group 4)
- [ ] 3. [user] Guide read, existing adventures compared (G group 5)

## Stage 2: formulas in the graphics (M1)
- [ ] 4. Contract and API (M1 group 1)
- [ ] 5. Model, control and parameters (M1 groups 2 and 3)
- [ ] 6. [user] Walk-through (M1 task 4.2)

## Stage 3: formulas in the settings of the map (M2)
- [ ] 7. Map colours, styles and the game's graphics (M2 groups 1 to 3)
- [ ] 8. [user] Walk-through (M2 task 4.2)

## Stage 4: release
- [ ] 9. [user] Merge G to `main` and check that `/play/engine/snake-engine.js` reports 1.10.0 in production
- [ ] 10. [user] Merge the monorepo changes, API before site
- [ ] 11. [user] In production: play an adventure from before these changes, and one that uses them
