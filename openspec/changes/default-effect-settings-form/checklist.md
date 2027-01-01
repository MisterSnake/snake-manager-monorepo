# Cross-repo checklist: settings of the game's effects

End-to-end order. Each line points to the detailed tasks.
- **G** = private repo `snake-game` (local folder `../snake-game/Hipersnake 19`), change `default-effect-settings`.
- **M** = this repo, change `default-effect-settings-form`.

`[user]` = done by the user; Claude gives the steps and waits for confirmation.

## Stage 1: engine 1.14.0 (G)
- [x] 1. Tasks of G finished. The effect of eating keeps all its rays, as in the game (2026-12-31)
- [ ] 2. [user] Try the settings and confirm their limits: M copies them (G task 4.4)

## Stage 2: editor (M)
- [x] 3. Contract, model, controls and places (M groups 1 to 3)
- [ ] 4. Checks and [user] walk-through (M group 4)

## Stage 3: release
- [ ] 5. [user] Merge G to `main` and check that `/play/engine/snake-engine.js` reports 1.14.0 in production
- [ ] 6. [user] Merge M: it deploys the API and the site
- [ ] 7. [user] In production: adjust a crash, play the map, and check that an adventure without settings looks as before
