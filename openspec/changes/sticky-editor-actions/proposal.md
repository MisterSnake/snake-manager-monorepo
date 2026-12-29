# Proposal

## Why

In the adventure editor, Cancel and Save are at the end of a long section and Test is at its top, so the author scrolls to reach them. Test also ignores most edits that have not been saved, without saying so: they stay in the section's form until Save.

## What Changes

- A map's General, Desktop and Mobile tabs get one action bar with Test, Cancel and Save Changes, sticky at the bottom of the editor. The global sections get the same bar without Test, shown only while there is something to save.
- The menus that already stick to the bottom (marking a wall zone, picking a template's parameter) sit above the bar when both are shown.
- Test, on the tabs and on each row of the map list, is available only while no section of the adventure has unsaved changes. Otherwise it is disabled and the editor says where the changes are.
- Unsaved changes mean real edits: entering and leaving a field is no longer one.
- Changes stay unsaved until the API confirms the save. After a failure, Save can be tried again.
- Choosing, creating or deleting a map asks before discarding the current map's unsaved changes, which are lost silently today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `adventure-editor`: the action bar, its place under the temporary menus, what counts as unsaved, failed saves, and the confirmation before discarding.
- `map-test`: when Test is available and where it is on the tabs; a test plays the saved state.
- `configuration-templates`: Save and Cancel are disabled, not hidden, when a map's section has nothing to save.

## Impact

- `snake-manager/` only: the hosts of the section editor, the map editor and list, `AdventureContext`, `EditAdventureComponent`, the two temporary menus, and every editor that marks its form as touched.
- No change to the API, the engine or the saved JSON.
