# Tasks

> Cross-repo order: `checklist.md` in this change. Engine work: private repo `snake-game`, change `engine-device-option` (engine 1.7.0).
> Branch: create `features/editor-adventure-actions-and-device-tests` from `main` before the first task.
> Commands run in `snake-manager/`: `npm test`, `npm run lint`, `npm run build`.

## 1. Editor page actions (no engine change)

- [ ] 1.1 `GamePlayerService.play` takes `returnTo: 'list' | 'editor'` (default `'list'`) and exposes it while a game is open; `game-player` shows "Exit to editor" / "Return to editor" for `'editor'` (design D2); verify with specs: the toolbar reads "Exit to list" for a game started with no `returnTo` and "Exit to editor" for `'editor'`, and the adventure list's specs pass unchanged
- [ ] 1.2 Header of `edit-adventure`: "Back to adventures" (`routerLink` `/Adventures`) and Play, which calls `player.play(() => loadPlayableConfiguration(service, id), …, 'editor')` from the click, with a tooltip saying it plays the saved adventure (design D1); verify with specs in `edit-adventure.component.spec.ts`: the back button links to `/Adventures`, and Play calls the player once with a loader that requests the route's adventure from the server
- [ ] 1.3 Update `CLAUDE.md` ("Playing inside the editor": the header's Play and back button, the return label); verify the text matches the code; `npm run lint` and `npm test` pass

## 2. One test dialog for the map editor (no engine change)

- [ ] 2.1 Move `<app-map-test-dialog>` from `map-list` to `map-editor`; the row's Test is emitted up and opened there; `map-list` emits `busyChange` (creating, deleting or reordering) (design D3); verify with a new `map-editor` spec that a row's Test opens the dialog for that map, and that the existing `map-list-element` and `map-test-dialog` specs pass
- [ ] 2.2 `MapTestDialogComponent.open(adventure, map, device)` with `'auto' | 'desktop' | 'mobile'`, the title naming the device ("on this device", "on desktop", "on mobile"), and `accept()` passing `dispositivo` only for desktop and mobile (design D4); verify with `map-test-dialog` specs: each device's title, the options given to `player.play` (no `dispositivo` for `'auto'`, `'mobile'` for mobile), and the configuration built is the same for all three
- [ ] 2.3 A Test button at the top of the General Device Config, Desktop Config and Mobile Config tabs, opening the dialog for the selected map with `'auto'`, `'desktop'` and `'mobile'`, hidden while `busyChange` is true; after the test the same tab is shown (design D3); verify with `map-editor` specs: each tab's button opens the dialog with its device, no button while a map is being created, and the active tab is unchanged after the dialog closes

## 3. Engine 1.7.0 (needs the engine change's group 2)

- [ ] 3.1 Copy the engine's 1.7.0 `snake-engine.d.ts` and `snake-engine.schema.json` into `app/engine/`; verify `npm run build` compiles `dispositivo` in the dialog's options and the schema specs pass (the `x-engine-api` comparison and the field limits)
- [ ] 3.2 `GamePlayerService`: `DEVICE_MINOR = 7`; a game with `dispositivo` on an older engine warns "The game engine cannot test a map as another device yet." and closes (design D5); verify with `game-player.service` specs: 1.6.0 with `dispositivo` mounts nothing and warns, 1.6.0 without it mounts as before, 1.7.0 passes `dispositivo` to `montarJuego`
- [ ] 3.3 Update `CLAUDE.md` ("Playing inside the editor" and "Game engine contract": the tab Test buttons, the dialog's device, `dispositivo` from 1.7.0, controls follow the real device; "Specs" says this change is in progress and that the site deploys after the engine release); verify the text matches the code; `npm run lint`, `npm test` and `npm run build` pass

## 4. Integration

- [ ] 4.1 [user] With both dev servers (`npm start` here and the game's dev server on :5173 with the engine change), on a computer: Play from the editor header plays the saved adventure and "Exit to editor" returns to the same view; "Back to adventures" opens the list; a Mobile Config test reads the mobile sections (for example a different game speed), shows no on-screen buttons and steers with the keyboard; a General test reads the desktop sections
- [ ] 4.2 [user] Same on a phone or the browser's device emulation (mobile user agent, touch): a Desktop Config test reads the desktop sections and shows the on-screen buttons

## Workflow follow-up

- Deploy the site only after the engine 1.7.0 release (checklist stage 3).
- Archive this change and sync the `map-test` and `adventure-editor` specs.
