# Proposal

## Why

Once inside an adventure, the author has no direct way back to their list and no way to play the whole adventure without leaving the editor. The map test plays only as the author's own device reads the configuration, so the Desktop and Mobile sections of a map cannot be tried from the other kind of device.

## What Changes

- The adventure editor page's header gets a "Back to adventures" button (to `/Adventures`) and a Play button that plays the adventure as stored on the server, from its first map, in the in-app player. The player's exit and "cleared" buttons then say they return to the editor.
- Each of the map editor's device tabs (General Device Config, Desktop Config, Mobile Config) gets a Test button at its top for the selected map. It opens the existing test dialog (level and test-only values) with a device:
  - General Device Config: the device the author is using (no device is forced), as the map list's Test does today.
  - Desktop Config: the configuration is read as on a computer.
  - Mobile Config: the configuration is read as on a phone or tablet.
  The dialog's title names the device. The controls always follow the author's real device: on a computer no on-screen buttons are shown (the keyboard steers), and on a phone or tablet the on-screen buttons are shown even in a Desktop test.
- Desktop and Mobile tests need engine API 1.7.0 (`dispositivo` option of `montarJuego`); with an older engine they show a warning and do not start. General tests keep working on 1.2.0 or later.
- The engine's `snake-engine.d.ts` and `snake-engine.schema.json` copies are updated to 1.7.0.

## Capabilities

### New Capabilities

- `adventure-editor`: the adventure editor page's own actions: returning to the adventure list and playing the adventure from inside it.

### Modified Capabilities

- `map-test`: map tests can be started from the top of each device tab of the map editor, and a test plays as the author's device, as desktop or as mobile; Desktop and Mobile tests need engine 1.7.0.

## Impact

- Editor (`snake-manager`): `edit-adventure` (header buttons), `map-editor` (Test button per device tab; the test dialog moves up from `map-list` so both places share it), `map-test-dialog` (device), `GamePlayerService` (the device option, its version check, the label of the return button) and `game-player`, the engine `.d.ts` and schema copies.
- Depends on the private engine change `engine-device-option` (engine 1.7.0): deploy the site after that release. The cross-repo order is in `checklist.md`.
- No API change.
