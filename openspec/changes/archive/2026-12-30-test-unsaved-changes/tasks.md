# Tasks

> Order of work: `checklist.md` in this change. Branch: `features/test-unsaved-changes`.
> Commands run in `snake-manager/`: `npm test`, `npm run lint`, `npm run build`.

## 1. Making a draft

- [x] 1.1 `map-test/model-snapshot.ts`: snapshot, `keep` and restore (design D2); verify with specs: changed, added and removed properties, replaced and edited arrays, cycles, same identities after restoring, and a full adventure holding only plain fields
- [x] 1.2 Split the section editor's `save()` into `write` and the rest, and turn the hosts' event into `SectionCommand` (design D3); verify that the existing specs of saving and cancelling pass, and with a spec that a draft leaves `cleared`, `loadedNames` and both queues as they were
- [x] 1.3 Review every handler of the save event, and call `keep` where an editor writes into an object of its own: `board`, `walls`, `enemy-quantities`, `range-details`, `item-limit`, `on-die-parameters` and the section's quantities (design D2); verify with a spec per editor that has one: after a draft, changing its option shows the same values as without the draft
- [x] 1.4 `UnsavedSection.write` and `valid`, and `AdventureContext.draft` (design D1, D4); verify with specs: every kind of edit (number, calculation, cleared field, board, enemy, item, quantities, limit, strategy, event, graphic, wall zone, styles, colours, profile, renamed template, map-section template body) is in the draft; the model is the same before and after; the draft equals the body of the PATCH that saving sends; Cancel returns to the loaded values; and a section that throws leaves the model as it was

## 2. Testing with it

- [x] 2.1 The dialog opens with the draft, names the unsaved sections, and refuses invalid ones by name (design D5, D6); verify with specs for each scenario of "The dialog tells what is not saved" and "Availability of a test", for a new variable, and for a draft with library templates being expanded
- [x] 2.2 `map-editor` passes whether the tested map is the selected one (design D4); verify with a spec that tests another map while the selected one has changes, valid and invalid
- [x] 2.3 `testBlocked` only while saving, in the bar and above the map list (design D5); verify by updating the specs that expected Test disabled, and with one for a failed save and one for a changed template version
- [x] 2.4 Update `CLAUDE.md` ("Playing inside the editor", "Unsaved changes and the action bar", and the rule that an editor writing into its own object on save calls `keep`); verify the text matches the code

## 3. Integration checks

- [x] 3.1 `npm run lint`, `npm test` and `npm run build` pass
- [x] 3.2 Check in a browser with a real adventure: edit the board, a number and a global section, test, close the player, and see the same edits, Save Changes enabled, no PATCH among the requests, and Cancel returning to the saved values
- [x] 3.3 [user] Walk-through: test unsaved changes from each tab and from the map list, with an adventure that uses library templates, then cancel, and again and save

## Workflow follow-up

- Archive the change and sync its spec once the walk-through is done.
