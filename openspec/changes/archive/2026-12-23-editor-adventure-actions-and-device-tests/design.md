# Design

## Context

See proposal.md for why.

- `EditAdventureComponent` (`/Adventures/Edit/:id`) shows the adventure's name in a header card and the editor in an accordion. The adventure list already plays a stored adventure with `GamePlayerService.play(() => loadPlayableConfiguration(service, dbId))`; the API returns it expanded.
- `MapEditorComponent` has four tabs (Map List, General Device Config, Desktop Config, Mobile Config); the device tabs show only with a map selected. `MapListComponent` owns the busy state (`isCreating`, `isDeleting`, `isSorting`) and the `MapTestDialogComponent`, opened by each row's Test button.
- `MapTestDialogComponent.accept()` builds the single-map configuration and calls `player.play(..., { mapa, singleMap, globalVariables })`. `GamePlayerService` refuses single-map games below engine 1.2 and adds `alAviso` from 1.6.
- The `game-player` toolbar's button reads "Exit to list", or "Return to list" once an adventure is cleared.
- Engine 1.7.0 adds `OpcionesJuego.dispositivo?: 'desktop' | 'mobile'`: it chooses the device the configuration is read for (device sections, templates, generation settings, `{{game_is_mobile}}`); controls and layout always follow the real device. Without it the engine detects the device, as today.

## Goals / Non-Goals

**Goals:**
- One dialog and one path for every map test, with the device as one more input.
- The editor Play reuses the list's path.

**Non-Goals:**
- Playing unsaved edits with Play (decided: the stored adventure, as the list plays it).
- An unsaved-changes guard when leaving the editor page: the header button behaves like the nav bar's Editor link does today.
- Changing the device of the editor's own checks or previews.

## Decisions

### D1. Header actions
A "Back to adventures" link above the header card (`routerLink="/Adventures"`, so the router's `NavigationStart` closes any player as it does today), and Play in the card. The link first sat inside the card; the user moved it above after seeing it. Play calls `player.play(() => loadPlayableConfiguration(this.adventureService, id), …)` straight from the click (full screen needs it), with the route's id, and its tooltip says it plays the saved adventure. No new service method.

### D2. The return label
`GamePlayerService.play` takes a `returnTo: 'list' | 'editor'` (default `'list'`) beside the engine options, kept in a signal while the game is open; `game-player` shows "Exit to editor" / "Return to editor" for `'editor'`. Only the editor's Play passes `'editor'`. Map tests keep `'list'`: they return to the map list (spec `map-test`, "Returning to the map list"), so their label does not change.
Alternative: neutral labels ("Exit", "Close") everywhere. Rejected: the list's labels are specified and say where the author lands.

### D3. One dialog, owned by the map editor
`<app-map-test-dialog>` moves from `MapListComponent` to `MapEditorComponent`. The map list's row Test emits `testMapEvent` up (its existing output chain) and the map editor opens the dialog; each device tab's Test opens it too, for `selectedMap()`. The map list also emits its busy state (`busyChange: boolean`, true while creating, deleting or reordering), and the device tabs hide their Test button while it is true. "A map being created" is covered by the same flag, since the new map is selected while `isCreating` holds.
Alternative: a second dialog inside each `edit-map-parameters`. Rejected: three copies of a modal with global ids, and the dialog already needs the whole adventure, which only the map editor has.

### D4. The device as a dialog input
`MapTestDialogComponent.open(adventure, map, device)` with `device: 'auto' | 'desktop' | 'mobile'` (the map list passes `'auto'`, the General tab `'auto'`, the other tabs their own). The title reads "Test <map> on this device", "… on desktop" or "… on mobile". `accept()` adds `dispositivo` to the options only for `'desktop'` and `'mobile'`. `buildMapTestConfiguration` does not change: the engine applies the device, so the editor does not rewrite sections.
Alternative: copy the chosen device's sections over the other device's before playing (no engine change). Rejected with the user: `{{game_is_mobile}}` and the engine's own device lookups would still follow the real device.

### D5. Version check
`GamePlayerService` gets `DEVICE_MINOR = 7` next to `SINGLE_MAP_MINOR` and `WARNINGS_MINOR`; when `options.dispositivo` is set and the engine is older, it shows "The game engine cannot test a map as another device yet." and closes, as the single-map check does. A test without `dispositivo` keeps today's checks. The `.d.ts` and `snake-engine.schema.json` copies are replaced with 1.7.0's; the schema spec that compares `x-engine-api` follows.

## Risks / Trade-offs

- [Mobile test on a computer looks like a computer game (no buttons, desktop layout)] → intended, and the dialog title says which configuration is used; the spec's "Controls follow the real device" makes it explicit.
- [Moving the dialog breaks the row's Test] → no spec covers the map list opening the dialog today (only `map-list-element` emitting it), so a new map editor spec covers both the row and the tab buttons opening it.
- [Play from the editor plays stale data after unsaved edits] → the tooltip says it plays the saved adventure (spec "Unsaved edits").
- [Production engine older than 1.7.0 after a site deploy] → device tests warn and do not start; deploy the site after the engine release (checklist).
