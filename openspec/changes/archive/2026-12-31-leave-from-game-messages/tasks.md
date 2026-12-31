# Tasks

## 1. Player

- [x] 1.1 Pass `alSalir` from engine 1.12.0 and close the player with it. Verified with `game-player.service.spec.ts`: adventure, random adventure and map test.
- [x] 1.2 Do not offer "Return to list" with those engines. Verified with `game-player.service.spec.ts`.
- [x] 1.3 Show no exit button with those engines, and "Back to full screen" only on touch devices. Verified with `game-player.component.spec.ts`.
- [x] 1.4 Add `alSalir` to the copy of the engine's types and to `CLAUDE.md`. Verified with the build.

## 2. Checks

- [x] 2.1 Lint, tests and build pass.
- [ ] 2.2 [user] In the editor with engine 1.12.0: clear an adventure and restart it (no button stays), lose every life and press Esc (the list returns), and pause in full screen and press Esc once (the list returns).

## Workflow follow-up

- With the release of engine 1.12.0, copy its schema and graphics guide as with every release.
