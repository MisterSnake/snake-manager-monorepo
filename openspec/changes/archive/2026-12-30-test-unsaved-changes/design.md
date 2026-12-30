# Design

## Context

See proposal.md for why.

- What the author edits stays in each section's form and in its nested editors (board, quantities, item limit, on-die, template bodies) until Save. Save has them write into the model, in place, and `GlobalAdventure.getSnakeParams()` turns the model into the JSON.
- Cancel loads the forms again from the model, so the model must keep the values from before the edits.
- Save also has effects beyond the section: it queues template renames (`renameOnSave`) and copied graphics (`useGraphicsOnSave`), forgets the cleared fields (`cleared`) and takes the current template names as the loaded ones (`loadedNames`).
- Some editors write into objects of their own that may not be in the model yet: `BoardComponent.wallsParameters` and `dimensions`, and the quantities held by `enemy-quantities` and the section editor. They read them again when an option changes.
- All of these writes are synchronous. The map's three tabs and the three global ones stay mounted, and only the selected map can have edits.
- The test dialog already works on a JSON in memory and expands it when needed.

## Goals / Non-Goals

**Goals:**
- What is tested is exactly what saving every section would store, produced by the same code.
- No trace of a test in the model, the forms or the queues.

**Non-Goals:**
- Playing the whole adventure with unsaved changes.
- Running the configuration check, the previews or the variable suggestions on unsaved values. The game's warnings after a test already cover numeric values.
- Testing a map that was never saved.
- Keeping unsaved changes after leaving the page.

## Decisions

### D1. A draft: write, copy, restore
`AdventureContext.draft(global, sections)` runs in one synchronous step:
1. takes a snapshot of the `GlobalAdventure` (D2);
2. has each of the given unsaved sections write its form into the model (D3), which returns its renames;
3. reads `getSnakeParams()`, makes a deep copy, because the JSON can share objects with the model, and applies the renames to it (`applyTemplateRenames`);
4. restores the snapshot, in a `finally`.

Nothing renders in between, so no component sees the temporary values. With no unsaved sections it is `getSnakeParams()`, as today.

Alternatives:
- Saving before the test. Rejected: it stores what the author only wants to try.
- Writing the forms into the model and leaving them there, as after a failed save. Rejected: Cancel could then only return the whole adventure to the last save, losing the other sections' changes.
- Having every editor write into a copy of the section. Rejected: the nested editors are bound to the loaded objects, so each would need a second write path, which could differ from Save.

### D2. The snapshot
A small module (`app/map-test/model-snapshot.ts`) walks an object graph and records the own properties of every object and array in it. Restoring puts them back into the same objects and removes the added ones, so identities, which the inputs of the editors rely on, do not change. Cycles are visited once. The models hold plain fields only (no signals, `Map`, `Set` or `#private` fields); a spec walks a full adventure and fails on anything else.

`keep(object)` adds another object to the snapshot. While a draft is made, `SectionContext.draft` holds it, and an editor that writes into an object of its own calls `keep` before writing. Every handler of the save event is reviewed for this.

### D3. Writing apart from saving
The section editor's `save()` is split: `write(section)` puts the form into the model and returns the renames, and `save()` calls it and then does the rest: queues the renames and the copied graphics, empties `cleared` and updates `loadedNames`. A draft only calls `write`.

The hosts' event to the section editor becomes a `SectionCommand` (save, cancel, or a draft that collects the renames) instead of a boolean. The events of the nested editors stay boolean: for them a draft is a save.

`beforeSave` runs in a draft too. It applies a map-section template's body to the section's working copy of its templates, not to the model, and Cancel drops that copy. Renaming a template already does the same.

### D4. Which sections
The global sections always count, and those of the selected map only when it is the one being tested: from the map list the author can test another one. `UnsavedSection` gets `write` and `valid` beside `revert`, and `map-editor` says whether the tested map is the selected one. All three device sections of the map count whatever the device of the test, because saving and inheritance do not depend on it.

### D5. When a test cannot start
- `testBlocked` keeps one reason: a save in progress. The model may be rebuilt when it starts, and the wait is short.
- Validity is read when Test is clicked. A form's status is not a signal, and its events also come while a template renders, so a disabled button in another tab could not follow it safely. The dialog opens, names the sections with values that cannot be saved, and keeps Accept disabled. The condition is the one Save Changes uses (`valid`), so it includes an incomplete wall zone and appearance percentages that add up to 0. No draft is made then.
- After a failed save, or with a template version changed and not saved, the model already holds the changes and the test plays them.
- A failed expansion is shown in the dialog, as today.

A template with an empty or repeated name does not make a section invalid. As on Save, it is left out of the test.

### D6. The dialog
`MapTestDialogComponent.open` asks for the draft instead of reading the model. It shows "Includes unsaved changes in: ..." with the sections' labels. After a failed save or a changed template version it says "Includes changes that are not saved". The variables, and the expansion, use the draft, so a variable that is not saved yet is offered.

## Risks / Trade-offs

- [An editor writes into an object outside the snapshot, and a trace of the test stays] → the review in D2, and a spec that edits every kind of field, makes a draft, and compares the model, the queues and the forms before and after, then Cancels and compares with the loaded adventure.
- [The draft differs from what Save stores] → a spec compares the draft with the body of the PATCH that saving the same edits sends.
- [An error in the middle leaves the model half written] → restoring is in a `finally`; a spec makes a section throw.
- [An author takes a tested change for a saved one] → the dialog says it is unsaved, and Save Changes stays enabled.
- [The snapshot walks the whole adventure on each click] → it is of the size of the JSON, and happens once per test.
- [The API can refuse to save something that a test plays, such as a disabled template added again] → accepted: the save says why.
