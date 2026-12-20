# Cross-repo checklist

End-to-end order of work. Each line points to the detailed task.
- **M** = this repo (`snake-manager-monorepo`), `openspec/changes/editor-full-game-configuration/tasks.md`, branch `features/editor-full-game-configuration`.
- **G** = private repo `snake-game` (local folder `../snake-game/Hipersnake 19`), a companion change to be created at step 4 (configuration schema and template resolver, engine API 1.3.0).

`[user]` = done by the user; Claude gives the steps and waits for confirmation.

**Resuming in a new session:** read this file, find the first unticked box, open the `tasks.md` of the repo it names and continue with `/opsx apply <change>` in that repo. Tick the box here and in `tasks.md` when each step is done and verified.

## Stage 1: editor work that needs no engine change (M)
- [x] 1. Templates are never lost, and one parameter-section model (M groups 1–2)
- [x] 2. Scalars, placement failure strategies, variables and events (M groups 3–5)
- [x] 3. Conditions and item behaviour (M groups 6–7)

## Stage 2: engine 1.3.0 (G)
- [x] 4. Create the companion change in the game repo (`/opsx propose` there): JSON Schema of the game configuration with one `$defs` entry per node type (graphics may stay loosely typed), a pure template resolver per device and map in the public API, `VERSION_API` 1.3.0, the schema and `.d.ts` published with the release
- [x] 5. Implement and test it in G; the schema validates the engine's own example configurations

## Stage 3: templates and validation (M + G)
- [x] 6. Engine 1.3.0 contract in the editor (M group 8); needs step 5
- [x] 7. Templates (M group 9)
- [x] 8. Local integration and [user] walk-through with both dev servers (M group 10)

## Stage 4: release
- [ ] 9. [user] Merge G to `main`: the release with engine 1.3.0 triggers `deploy-web` in this repo; check `/play/engine/snake-engine.js` reports 1.3.0 and the schema is served in production
- [ ] 10. [user] Merge M to `main` (after step 9) and check editing, templates, Play and Test in production

Stage 1 can be merged to `main` on its own before stage 2 if useful: it does not need the new engine.
