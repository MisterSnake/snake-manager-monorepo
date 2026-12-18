# Tasks

> Cross-repo order: see `checklist.md` in this folder. The engine part lives in the private game repo: `openspec/changes/engine-single-map-test-options/`.
> `[user]` tasks are done by the user; Claude gives the steps and waits for confirmation.
> Branch: `features/editor-map-list-new-functionalities`.

## 1. Configuration round trip keeps unknown keys

- [x] 1.1 Add `unknownKeys(record, ownedKeys)` (deep copy of the record without the owned keys) and `withUnknownKeys(built, extra)` to `utils.ts` (design D1); verify with unit tests in `utils.spec.ts` (owned keys never copied; the result does not share objects with the input)
- [x] 1.2 Leaf models (`Quantity`, `Dimensions`, `MapRange`, `OnDieParameters`, `FruitData`, `EnemyData`) keep `extra` with an explicit `OWNED_KEYS`; `clone()` of `FruitData`/`EnemyData` copies `extra`; verify per model: unknown keys survive load → save, and clearing every owned key leaves none of them in the output
- [x] 1.3 Container models (`SnakeDefinitionParameters`, `FruitList`, `EnemyCandidates`, `EnemyDefinitions`, `WallParameters`, `MapParameters`, `AdventureGlobalParameters`, `GlobalMap`, `GlobalAdventure`, including the `general_configurations` object itself): `MapParameters` owns the map section record; a model whose only content is `extra` returns it instead of `null`; verify with the same per-model tests
- [x] 1.4 Round-trip specs in `models/globalAdventure.spec.ts` for every scenario of spec `adventure-configuration-roundtrip` (events and conditions in a map and in a fruit item, global `define_templates`/`lives`, unknown top-level and map-level keys, a device section holding only `appearance`, reordering and removing maps, a cleared `fruit_required`); verify the existing snapshot is unchanged and `npm test` passes
- [x] 1.5 Board editor keeps unknown keys through edits: extend `walls.component.behavior.spec.ts` so that loading a map whose fruit and enemy hold unknown keys, moving another fruit and saving keeps them; verify `npm test` and `npm run lint` pass
- [x] 1.6 Update `CLAUDE.md` ("Frontend configuration models"): models keep unknown keys in `extra` with an `OWNED_KEYS` list, and a new modelled key must be added to that list; verify the text matches the code

## 2. Adventure list: Play and publication badge

- [x] 2.1 `GamePlayerService`: toast text in English; `EngineLoaderService` exposes the loaded `VERSION_API`; verify existing specs pass and the new getter is covered
- [x] 2.2 `adventure-list-element`: `published` input and a "Published"/"Draft" badge; a Play button in the normal row state that emits `playAdventureEvent`; `adventure-list` passes `[published]="adventure.ready"`, and the badge updates after publishing from the preview (design D7); verify with a spec for both badges and a manual check of publishing
- [x] 2.3 `adventure-list.play()` calls `GamePlayerService.play()` with a loader that fetches `getAdventure(dbId)` (and parses text configurations like `PublishedListComponent`); verify with a spec using a stubbed player that Play calls `play()` once for a draft, that no Play button shows while creating or deleting, and manually that closing the game returns to the same list with the same selection
- [x] 2.4 Game player: a "Return to list" button once an adventure started from a list is cleared; verify with the service and component specs

## 3. Engine 1.2.0 contract

- [x] 3.1 Copy `snake-engine.d.ts` from the game's 1.2.0 release (needs checklist step G; added the new options from the local game branch, which is what the release will publish) to `app/engine/snake-engine.d.ts` (`singleMap`, `globalVariables`); verify `npm run lint` and the build pass
- [x] 3.2 `GamePlayerService.play(loadConfiguration?, options?)` passes the options to `montarJuego`; with `singleMap` it adds an `alTerminar` that closes the player; with `singleMap` and an engine below 1.2.0 it shows the warning and does not mount (design D6); verify with specs against a fake engine reporting 1.1.0 and 1.2.0

## 4. Map test

- [x] 4.1 `buildMapTestConfiguration(adventure, mapIndex, level)` (design D3); verify with unit tests: map 2 as level 2 and as level 4 (padding with `{}`), `general_configurations` untouched, the input not mutated, and options `{ mapa, singleMap: true }`
- [x] 4.2 `findGlobalVariables(adventure, mapIndex)` (design D4); verify with unit tests for every scenario of the "Test-only values" requirement, plus type inference (number, yes/no, conflict → number), templates referenced transitively, template cycles, variables in general sections, and a map with none
- [x] 4.3 `MapTestDialogComponent` (design D5): level select (1..number of maps, default = position), large Accept, test-only values in small type only when there are variables, fresh state on every open; Accept calls `play()` within the click handler with the test configuration and `globalVariables`; verify with specs: defaults for map 2 of 3, values reset on reopen, `play()` called synchronously with the expected configuration and options, closing without Accept starts nothing
- [x] 4.4 Test button in `map-list-element`, shown under the same conditions as delete, opening the dialog from `map-list` with the in-memory `GlobalAdventure`; verify with a spec (button hidden while reordering) and `npm run lint`
- [x] 4.5 Update `CLAUDE.md` ("Playing inside the editor" and "Game engine contract"): Play in the adventure list, map tests, the engine options used and the 1.2.0 minimum for tests; verify the text matches the code

## 5. Integration

- [x] 5.1 Full check with the game's dev server (`npm run dev` in the game repo with the engine change, `npm start` here): `npm test`, `npm run lint` and `npm run build` pass
- [x] 5.2 [user] Walk-through at `:4200`, using a hand-written adventure with `on_start`/`conditions` and a global variable: edit it and check the JSON keeps them; Play from the adventure list (draft and published; badge after publishing); Test map 2 as level 2 and as level 3 (level shown on screen), with a variable value that changes what appears; clear the map (the player closes back at the map list), lose all lives (same), close mid-test; reopen the dialog (values reset)

## Workflow follow-up

- After merge and deploy, archive this change (and `integrate-deployment-cicd` / `redesign-home-page` first, in their recorded order).
