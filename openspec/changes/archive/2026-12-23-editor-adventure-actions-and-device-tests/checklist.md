# Cross-repo checklist

End-to-end order of work. Each line points to the detailed task.
- **M** = this repo (`snake-manager-monorepo`), `openspec/changes/editor-adventure-actions-and-device-tests/tasks.md`, branch `features/editor-adventure-actions-and-device-tests`.
- **G** = private repo `snake-game` (local folder `../snake-game/Hipersnake 19`), `openspec/changes/engine-device-option/tasks.md`, branch `features/engine-device-option`.

`[user]` = done by the user; Claude gives the steps and waits for confirmation.

**Resuming in a new session:** read this file, find the first unticked box, open the `tasks.md` of the repo it names and continue with `/opsx apply <change>` in that repo. Tick the box here and in `tasks.md` when each step is done and verified.

## Stage 1: engine 1.7.0 (G)
- [x] 1. Configuration device separate from the hardware, with its tests (G group 1)
- [x] 2. `dispositivo` in `montarJuego`, `VERSION_API` 1.7.0, `snake-engine.d.ts` and docs (G group 2)

## Stage 2: editor (M); groups 1 and 2 need no engine change and can be done first
- [x] 3. Editor page: back button, Play, return label (M group 1)
- [x] 4. One test dialog in the map editor, with a device, and the tab Test buttons (M group 2)
- [x] 5. Engine 1.7.0 copies and the version check (M group 3); needs step 2
- [x] 6. [user] Walk-through with both dev servers, on a computer and on a phone or emulation (M group 4, G task 3.1)

## Stage 3: release
- [ ] 7. [user] Merge G to `main`: the release with engine 1.7.0 triggers `deploy-web` in this repo; check `/play/engine/snake-engine.js` reports 1.7.0 in production
- [ ] 8. [user] Merge M to `main` (after step 7, so production never offers Desktop and Mobile tests on 1.6.0) and check Play, Back and the three tab tests in production
