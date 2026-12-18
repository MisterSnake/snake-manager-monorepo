# Proposal

## Why

An author working in the editor cannot play what they are building: the adventure list has no way to launch a game, it does not say which adventures are published, and a single map can only be tried by publishing the whole adventure and playing from the first map. On top of that, every save rebuilds the configuration from the editor's models and silently drops every key the editor does not model (events, conditions, item actions, templates, graphics...), so anything written by hand for the engine is lost on the first edit.

## What Changes

- **Adventure list (editor):** each saved adventure gets a **Play** button that plays it in the in-app player (drafts included, since the owner can read them), and a **Published / Draft** badge from its `ready` flag. Closing the game returns to the same list.
- **Map test (editor):** each map in the map list gets a **Test** button. It always opens a dialog with:
  - a level dropdown (1 to the number of maps), preselected with the map's position in the list;
  - a large **Accept** button that starts the test in full screen;
  - in small print, "test-only values" for the global variables the map uses (when it uses any). These values are ephemeral: never saved, never written to the adventure, and not remembered between tests.
- The test plays only that map, as the chosen level, with the adventure's general configuration inherited, built from the editor's current in-memory state. Clearing the map ends the test successfully; losing all lives ends it too; either way the player returns to the same map list.
- **Configuration round trip (editor):** loading and saving an adventure preserves every key the editor does not model, verbatim. Keys the editor does model behave exactly as today (including removal when emptied).
- **Engine contract:** the editor adopts engine API 1.2.0 (minor, additive), delivered by a companion change in the private game repo: `mapa` also sets the starting difficulty, a single-map option that ends without restarting, and initial values for global variables. The Test button requires an engine of at least 1.2.0.
- Out of scope: any redesign of the editor UI, and non-linear or random map order (a later change; when it exists, the level dialog becomes essential because position will no longer imply level).

## Capabilities

### New Capabilities
- `adventure-list`: the editor's list of the author's adventures: publication status and playing an adventure from the list.
- `map-test`: testing a single map from the map editor: level selection, ephemeral global-variable values, inherited configuration, end of test and return to the list.
- `adventure-configuration-roundtrip`: loading and saving the adventure configuration without losing keys the editor does not model.

### Modified Capabilities
- (none: there are no archived specs yet; the engine contract from `integrate-deployment-cicd` is not archived and is extended here through `map-test`)

## Impact

- `snake-manager/src/app/models/*`: every model keeps the record it was loaded from and merges its unknown keys back when saving; `globalAdventure.spec.ts` gains round-trip cases.
- `snake-manager/src/app/components/adventure-list-element/`, `adventure-list/`: Play button and badge.
- `snake-manager/src/app/components/map-list/`, `map-list-element/`, new `map-test-dialog/`: Test button and dialog.
- New map-test helpers (test configuration builder, global-variable scanner) under `snake-manager/src/app/`.
- `snake-manager/src/app/services/game-player.service.ts`: accepts engine options and closes the player when a single-map test ends.
- `snake-manager/src/app/engine/snake-engine.d.ts` (copied from the game's 1.2.0 release) and `engine-loader.service.ts` (minimum minor version for Test).
- Depends on the private game repo's change `engine-single-map-test-options` (engine 1.2.0); the cross-repo order is in `checklist.md`.
- No API (`snake-api`) or deployment changes.
