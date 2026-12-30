# Proposal

## Why

Test is disabled while any section has unsaved changes, so an author has to store a change before seeing how it plays, even one they only want to try. Trying a value and going back to the old one takes two saves of the adventure, which players may be playing if it is published.

## What Changes

- A map test plays the map as it is in the editor, with the unsaved changes of all its sections and of the global ones. Nothing is stored.
- The test dialog names the sections whose unsaved changes the test includes.
- After a test the editor is as it was: the same changes are still unsaved, and Save Changes and Cancel do what they would have done without it.
- Test is no longer disabled by unsaved changes, by a failed save or by a template version changed and not saved. It stays disabled only while a save is in progress.
- When one of the sections the test reads has values that could not be saved, the dialog names it and the test cannot start.
- Not changed: a map being created has no Test until it is saved, and the header's Play plays the adventure as stored.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `map-test`: a test includes unsaved changes, leaves them as they were, and is refused only for values that could not be saved or while saving.

## Impact

- `snake-manager/` only: the section editor and the nested editors that write on save, its two hosts, `AdventureContext`, the map editor, the map list and the test dialog.
- No change to the API, the engine, the database or the saved JSON. An adventure with library or inner templates is still expanded through `POST /adventures/:id/expand`, which only reads.
