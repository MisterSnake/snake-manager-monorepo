# Design

## Context

See `proposal.md` for the motivation and `specs/` for the required behaviour.

Current state that shapes the approach:

- Games already run in the in-app player: `GamePlayerService` mounts the engine in the full-screen overlay `<app-game-player>` (in `app.component.html`), on top of whatever page is open, and `PublishedListComponent.play()` is the existing caller. Nothing navigates, so the page underneath keeps its state; the service closes the game on any `NavigationStart`.
- The engine's public contract (`app/engine/snake-engine.d.ts`, API 1.1.0) is `montarJuego(element, configuration?, { mapa?, alTerminar? })`. In the engine, **level N always plays `custom_maps[N-1]`**: the starting map and the level are the same number, and after a map is cleared the game moves to the next index. There is no conditional or random map order (left for a later change).
- With 1.1.0, three things block a map test: `mapa` does not set the starting difficulty (it always starts at level 1's), clearing a map continues to the next one, and the end of a game offers "restart" instead of stopping. Global variables (`global_condition_name`) exist in the engine, start as `0`/`false`, and cannot be given an initial value from outside. The companion change `engine-single-map-test-options` in the private game repo adds all of this as API 1.2.0 (see D2).
- The editor's models (`models/`) read only the keys they know in `loadConfiguration` and rebuild the JSON from scratch in `getSnakeParams()`, so every save drops events, conditions, item actions, templates, graphics and any other key the editor does not model.
- The board editor's tools rebuild some model objects: `EnemyTool.save()` creates new `EnemyCandidates` and clones every `EnemyData`; `FruitData.clone()` copies only known fields.

## Goals / Non-Goals

**Goals:**
- One generic preservation mechanism for all object-shaped models, with no change in output for configurations that only hold modelled keys (the existing round-trip snapshot must not change).
- Map test built entirely from the editor's in-memory state plus three engine options; no API calls, no saved state.
- The new pieces (test configuration builder, global-variable scanner) are pure functions, unit-tested without the engine.

**Non-Goals:**
- Editing events, conditions or templates in the editor (they are only preserved).
- Map order (conditional or random) and anything it implies for levels.
- Restyling the adventure list, the map list or the dialogs beyond the new controls.

## Decisions

### D1. Unknown keys: each model keeps the rest of its record

Every model that is loaded from a JSON object keeps `extra: JsonObject`, the loaded record **minus the keys that model owns** (an explicit `OWNED_KEYS` list per model: every key it reads or writes). Saving returns the built object merged with `extra`, which never contains an owned key. Helpers in `utils.ts`: `unknownKeys(record, ownedKeys)` (a deep copy, so editing the model never mutates the loaded JSON) and `withUnknownKeys(built, extra)`.

- A cleared modelled value cannot come back, because owned keys are never in `extra`.
- Models that today return `null` when nothing is set ("no section") return the `extra` object instead when it is not empty.
- `clone()` methods (`FruitData`, `EnemyData`) copy `extra`, so the board tools keep each fruit's and enemy's unknown keys. Objects created from scratch by the editor start with an empty `extra`.
- Where two models read the same JSON object, one of them owns the record. `MapParameters` owns the map section record, including `walls`, `snake`, `fruit_list` and `dimensions`, which it delegates to `WallParameters`/`Dimensions`. `GlobalAdventure` also keeps the unknown keys of `general_configurations` itself, besides `general`/`desktop`/`mobile`.
- Editor components that used to replace a loaded object with a new one keep its `extra`: the on-die editor now edits the loaded section, the dimension editors (adventure and board) copy `extra`, and a fruit range cropped by a resize copies it too.
- A removed snake takes its unknown keys with it. The snake's tail is rebuilt from its cells, so keys inside tail turns are not kept (only those of `snake` and `snake.head`).
- Key order: modelled keys first, unknown keys after. JSON key order has no meaning to the engine, and configurations without unknown keys serialize exactly as before.

Alternatives considered:
- **Deep-merge the saved JSON onto the stored one.** Rejected: it cannot tell a value the author cleared from one they never touched, and maps and fruit lists are matched by position, so reordering or deleting would attach keys to the wrong item.
- **Model every engine key.** Rejected: very large, and the editor would always lag behind the engine.

### D2. Engine options used by the editor (API 1.2.0)

The editor relies on the following additions to `OpcionesJuego`, delivered by the game repo. New names are in English, as that repo requires; existing Spanish names stay:

- `mapa` also sets the starting difficulty to that level's.
- `singleMap: true` plays only the level given by `mapa`: clearing it ends the game as a victory, and losing every life ends it as a loss. In both cases the engine shows its final message, does not restart, and calls `alTerminar` once the player dismisses that message.
- `globalVariables: Record<string, number | boolean>` sets the initial value of those global variables when the game starts. Unknown names are ignored.

The editor copies the new `snake-engine.d.ts` from the game's release. `ENGINE_API_MAJOR` stays 1.

### D3. Level ≠ index: place the tested map at the chosen position

Because level k always plays `custom_maps[k-1]`, testing map i as level k uses a **test configuration**: a deep copy of the adventure JSON from `GlobalAdventure.getSnakeParams()`, with `custom_maps` replaced by an array of length k whose entries 1..k-1 are `{}` (never played: the game starts at k and `singleMap` ends it there) and whose entry k is map i's JSON. `general_configurations` is untouched, so precedence and inheritance work exactly as in a full game, and per-map templates travel inside the map. The options are `{ mapa: k, singleMap: true, globalVariables }`.

A pure function `buildMapTestConfiguration(adventure, mapIndex, level)` returns `{ configuration, options }` (without `globalVariables`, which the dialog adds).

Alternative: an engine option to load one map with a different level number. Rejected: the placement above needs nothing new from the engine and keeps the engine's single notion of level.

### D4. Finding the global variables a map uses

A pure function `findGlobalVariables(adventure, mapIndex)` returns `{ name, type: 'number' | 'boolean' }[]`, sorted by name. It scans:

- the map's `general`/`desktop`/`mobile` sections;
- all three `general_configurations` sections, because per-map keys such as `on_start` fall back to them. Listing a variable the device will not use is harmless: it starts at the engine default;
- the templates those reference by name (`template: 'name'` or `template: { template_name }`), resolved against the map's `define_templates` and then the global ones, transitively, with a visited set against cycles.

Any object with a string `global_condition_name` is a variable. Its type comes from where it is used:
- **number:** inside `compare_equal`, `verify_range`, `add`/`multiply` lists or `minus`, or next to a numeric `set_value` (`n`, `{add}`, `{subtract}`, `{multiply}`);
- **yes/no:** next to a boolean `set_value`, or as a boolean condition (directly, or under `and`/`or`/`secuency`/`is_true`/`is_not_true`).

If the uses conflict, or the type is unclear, the variable is a number. The engine's built-in templates (`base_template`) are not visible to the editor and are not scanned.

### D5. Test dialog

`MapTestDialogComponent` uses the ngx-bootstrap modal already used for the delete confirmations, opened from the map list.
- Its state (selected level, variable values) is signals created fresh each time it opens, which is what makes the values ephemeral.
- Layout: the level `<select>` (1 to the number of maps, default = the map's 1-based position), then the Accept button (`btn btn-primary btn-lg w-100`), then the test-only values in `small` type: number inputs and checkboxes.
- Accept builds the test configuration and calls `GamePlayerService.play()` **in the same click handler**, since full screen needs the user gesture, then hides the modal.

The Test button sits in `map-list-element` next to delete, and is shown under the same conditions as delete (not while creating, deleting or reordering).

### D6. Player service: options, end of test, minimum version

`GamePlayerService.play(loadConfiguration?, options?)` passes the options to `montarJuego`.
- When `options.singleMap` is set, the service adds an `alTerminar` that calls `close()`, so the overlay closes once the final message is dismissed. Without `singleMap` (Play from either list), behaviour is unchanged.
- `EngineLoaderService` exposes the loaded `VERSION_API`. When `options` ask for `singleMap` and the engine's minor version is below 2, `play()` closes and shows the warning required by the spec, instead of mounting.
- The existing error toast ("No se pudo iniciar la aventura.") moves to English while this file is touched.

### D7. Adventure list: Play and badge

`adventure-list-element` gets a Play button (only in the normal row state, like edit and delete) and a badge. The badge gets its own `published` boolean input, because the preview sets `adventure.ready` in place: an input holding the same `Adventure` object would not refresh an OnPush element, but a changed boolean does. The list's template only runs again if something tells it to, so the preview also emits an event after a successful save, which the list handles. The row also takes a `saved` input (it has a `dbId`), which gates Play and the badge. Play fetches the configuration with `getAdventure(dbId)` inside `play()`'s loader, as `PublishedListComponent` does, so it always plays what is stored on the server.

## Risks / Trade-offs

- **[Risk]** A model's `OWNED_KEYS` misses a key it writes, so a cleared value comes back from `extra`. → **Mitigation:** one unit test per model: load a record with every owned key, clear them all, save, and expect none of them back. Plus round-trip tests with unknown keys at every level.
- **[Risk]** The editor is deployed with an engine older than 1.2.0, so `singleMap` would be ignored and the test would run on into the next maps. → **Mitigation:** the version check in D6, plus the deployment order in `checklist.md` (game release first).
- **[Trade-off]** The scanner can list variables the map does not really use (global sections, other device) and miss those only reachable through engine built-in templates. Over-listing is harmless (default values); missing ones simply start at the engine default.
- **[Risk]** Accept loses the full-screen gesture if anything async runs before `play()`. → **Mitigation:** the dialog prepares everything synchronously; covered by a spec that checks `play()` is called within the click handler.
- **[Trade-off]** Unsaved edits are tested as they are in memory, which is what the author sees. A test may therefore differ from the stored adventure until the save completes.

## Migration Plan

- No data migration: stored configurations are read the same way. The first save after this change starts preserving unknown keys; keys already lost by earlier saves cannot be recovered.
- Deployment order (detailed in `checklist.md`):
  1. Release game 1.2.0 (which triggers `deploy-web` with the new engine).
  2. Merge the editor.

  The preservation and adventure-list parts do not depend on the engine and can ship earlier.
- Rollback: revert the editor commit. The engine options are additive and harmless without the editor.
