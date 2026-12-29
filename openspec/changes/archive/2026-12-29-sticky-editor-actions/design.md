# Design

## Context

See proposal.md for why.

- `edit-map-parameters` and `edit-adventure-parameters` each hold a form, the shared section editor, and Cancel and Save after it, hidden with `visibility`. A map's three tabs and the three global ones stay mounted while hidden, so several sections can hold edits at once.
- `map-editor` owns the one test dialog. A tab's Test is at its top; each row of `map-list` has its own.
- The buttons show while the form is `dirty || touched`. Leaving a field makes it touched, and the editors use `markAsTouched()` to report edits made outside form controls.
- Save writes the form into the model, resets the form and emits `updateJson`; `EditAdventureComponent` then sends the whole configuration. A failure shows a toast, but the form is already clean, so Save is gone.
- The map tabs share one editor per device. Another map reloads it and drops its edits, while the form stays touched. Creating or deleting a map clears the selection, which destroys the editors. Reordering keeps them.
- `zoneMarking`'s bar (`section-parameters`) and the parameter picker (`template-definition-editor`) are sticky at `bottom: 0.5rem`. The picker is also used on the user template page, which has no action bar.

## Goals / Non-Goals

**Goals:**
- One definition of "unsaved" for Save, Cancel, Test and the confirmation.
- No edit of a map lost by moving to another one without a question.

**Non-Goals:**
- The Save button of My Templates.
- A guard when leaving the editor page.
- Detecting that an edit was undone by hand: it stays unsaved until Save or Cancel.
- Keeping each map's edits while another is open.

## Decisions

### D1. One bar component
`section-actions` (inputs: whether there are changes, whether the form is valid, saving, whether it has a Test and why that is blocked; outputs: `save`, `cancel`, `test`) replaces the buttons of both hosts. Its `:host` is `display: block; position: sticky; bottom: 0`, inside a block wrapper that also holds the form, so it stays in view along the whole section and rests at its end.
In a map tab it is always shown, because of Test. In a global section it is rendered only while there is something to save. `edit-map-parameters` emits `test` up, and `map-editor` opens the dialog as today. Test is still not offered while maps are being created, deleted or reordered.
Buttons are disabled, not hidden. The reason is visible text in the bar, since a disabled button's tooltip cannot be reached with the keyboard or on touch.

### D2. Menus above the bar
The bar publishes its measured height (`ResizeObserver`, as it can wrap on a phone) in the CSS variable `--section-actions-height` on the wrapper, and removes it when it goes. Both menus use `bottom: calc(var(--section-actions-height, 0px) + 0.5rem)`. Without a bar, as on the user template page, they stay where they are today. Fields in the wrapper get the same height as `scroll-margin-bottom`, so keyboard focus does not land under the bar.
Alternative: a fixed height. Rejected: it fails when the bar wraps or shows the reason. Alternative: moving the menus into the bar. Rejected: the picker belongs to a nested component used elsewhere.

### D3. Unsaved means dirty
Edits outside form controls call `markAsDirty()` instead of `markAsTouched()`, and the hosts, `SectionContext.hasUnsavedChanges` and `template-body` read only `dirty`. The sites are found by searching for `markAsTouched` under `components/` (section, board, walls and its enemy tool, fruit list, item limit, on-die, range details, enemy quantities). `touched` is left for validation messages only.
A section that loads another model object marks its host form pristine: nothing typed before is in it any more.

### D4. Shared state in `AdventureContext`
- `unsavedSections`: a signal with each section that has edits, by its host's key, with its label ("Mobile Config", "Global parameters: Desktop") and whether it belongs to the selected map. A host follows its form's `events` (`PristineChangeEvent`), because a form's `dirty` is not a signal and the app is zoneless. It removes its entry when destroyed.
- `saving`: a save has not been answered.
- `saveFailed`: the last save failed. The model then holds what the server does not.
- `testBlocked`: a computed reason or null, from the three above and `replaced` (public template versions changed and not saved). It names the sections.

Save is enabled while the section is valid, nothing is being saved, and it has edits, `replaced` has entries or `saveFailed` is set. Cancel has the same conditions without validity.

### D5. Failed saves
`saveFailed` works like `replaced`: it belongs to the adventure, so every section's bar offers Save and Cancel. Save sends the whole configuration again, and any successful save clears it. This also covers a failed save from the map list.
Cancel then has to undo what is already in the model: `EditAdventureComponent` keeps the configuration as last loaded or saved and reloads the editors from it.
Alternative: rolling the model back on failure. Rejected: the author's edits would be lost, or would have to be put back in the forms.

### D6. Asking before discarding
One dialog, `discard-changes-dialog`, hosted by `EditAdventureComponent` and requested through `AdventureContext.confirmDiscard(sections)`, which resolves to a boolean. It names the sections and offers "Discard changes" and "Keep editing"; closing it keeps editing. It is requested:
- before choosing another map or creating one, when the selected map has edits. On discard, those sections are cancelled first. `map-list` asks before it changes any of its own state. Choosing the map already selected does nothing.
- by a Cancel that reloads every editor (after a failed save, or with `replaced` entries), when another section has edits.

Deleting a map already has a dialog: it adds a line naming the sections whose changes will be lost, so the author answers once.
Global sections are not named when changing map, because their edits are kept. There is no "Save and switch": it would need answers for invalid values and failed saves.

### D7. Map list
The rows' Test buttons are disabled while `testBlocked` has a reason, shown once above the list. A click on a disabled one must not select the row.

## Risks / Trade-offs

- [An edit site is missed and Save does not appear] → the search in D3, and a spec per kind of edit that Save becomes enabled.
- [Test blocked by a tab out of sight] → the reason names the section.
- [Saving renamed or converted templates, or "Look for an update", reloads every editor and drops other sections' edits, as today] → not changed here; D3 keeps the state right after the reload. Follow-up candidate.
- [The bar takes height on a phone] → one compact line, wrapping only for the reason.
- [jsdom has no layout or `ResizeObserver`] → specs stub it and check the variable; the stacking is checked in a browser.
