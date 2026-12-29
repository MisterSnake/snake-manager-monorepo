# Tasks

> Order of work: `checklist.md` in this change. Branch: `features/sticky-editor-actions`.
> Commands run in `snake-manager/`: `npm test`, `npm run lint`, `npm run build`.

## 1. Unsaved state

- [x] 1.1 Edits mark forms dirty instead of touched at every site, and the hosts, `SectionContext.hasUnsavedChanges` and `template-body` read only `dirty` (design D3); verify with specs: a blur leaves the section without changes, and an edit of each kind (number, switch, board, enemy, item, strategy, event, graphic, map-section template body) marks it; no `markAsTouched` remains as an edit mark
- [x] 1.2 A section that loads another model object marks its host form pristine (design D3); verify with a spec that changes the section input after an edit
- [x] 1.3 `AdventureContext.unsavedSections`, `saving`, `saveFailed` and `testBlocked`; each host registers its section and removes it when destroyed (design D4); verify with specs: two edited sections are both named, saving one leaves the other, and each source of `testBlocked` gives its reason
- [x] 1.4 `EditAdventureComponent` sets `saving` and `saveFailed`, keeps the configuration as last loaded or saved, and Cancel after a failure reloads it (design D5); verify with specs: a failed PATCH keeps Save available, a retry sends the whole configuration and clears the state, and Cancel shows the stored values

## 2. Action bar

- [x] 2.1 `section-actions`, used by both hosts, replaces their buttons; Test moves from the top of the tab into it and is emitted up to `map-editor` (design D1); verify with specs: always present in a map tab, only with changes in a global section, the disabled states of each button, no Test while maps are busy, and each tab's Test opens the dialog with its device
- [x] 2.2 The bar publishes its height; both menus and the fields' `scroll-margin-bottom` use it (design D2); verify with specs that stub `ResizeObserver`: the variable follows the height and is removed with the bar

## 3. Test and map changes

- [x] 3.1 Rows' Test disabled with one reason above the list (design D7); verify with specs, including that a click on a disabled Test does not select the row
- [x] 3.2 `discard-changes-dialog` and `AdventureContext.confirmDiscard`; used before choosing or creating a map and by a Cancel that reloads other edited sections (design D6); verify with specs for keep, discard, closing the dialog, nothing to discard, the map already selected, and only global changes
- [x] 3.3 The delete dialog names the sections whose changes will be lost (design D6); verify with a spec

## 4. Close

- [x] 4.1 Update `CLAUDE.md` (the action bar and its CSS variable, dirty as the only edit mark, the shared state, the confirmation, Test on the saved state); verify the text matches the code; `npm run lint`, `npm test` and `npm run build` pass
- [x] 4.2 Check in a browser, at desktop and phone widths: the bar stays in view, both menus sit above it, also when it wraps, and the picker on a user template's page is at the bottom
- [x] 4.3 [user] Walk-through: edit, save, cancel and test from each tab; change map with changes; save with the API stopped and try again
