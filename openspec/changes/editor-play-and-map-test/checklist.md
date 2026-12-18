# Cross-repo checklist

End-to-end order of work. Each line points to the detailed task.
- **M** = this repo (`snake-manager-monorepo`), `openspec/changes/editor-play-and-map-test/tasks.md`, branch `features/editor-map-list-new-functionalities`.
- **G** = private repo `snake-game` (local folder `../snake-game/Hipersnake 19`), `openspec/changes/engine-single-map-test-options/tasks.md`.

`[user]` = done by the user; Claude gives the steps and waits for confirmation.

**Resuming in a new session:** read this file, find the first unticked box, open the `tasks.md` of the repo it names and continue with `/opsx apply <change>` in that repo. Tick the box here and in `tasks.md` when each step is done and verified.

## Stage 1: editor work that needs no engine change (M)
- [x] 1. Unknown keys survive load and save (M group 1)
- [ ] 2. Adventure list: Play and Published/Draft badge (M group 2)

## Stage 2: engine 1.2.0 (G)
- [ ] 3. `mapa` sets the starting difficulty; `singleMap`; `globalVariables`, with their tests (G groups 1–3)
- [ ] 4. Performance A/B green, `VERSION_API` 1.2.0, `snake-engine.d.ts` and docs (G group 4)

## Stage 3: map test (M + G)
- [ ] 5. Engine types copied and player options (M group 3); needs step 4
- [ ] 6. Test configuration, variable scanner, dialog and Test button (M group 4)
- [ ] 7. Local integration and [user] walk-through with both dev servers (M group 5)

## Stage 4: release
- [ ] 8. [user] Merge G to `main`: the release `game-<n>` with engine 1.2.0 triggers `deploy-web` in this repo; check `/play/engine/snake-engine.js` reports 1.2.0 in production
- [ ] 9. [user] Merge M to `main` (after step 8, so production never runs map tests against 1.1.0) and check Play and Test in production
