# Tasks

> Order of work: `checklist.md` in this change. Branch: `features/map-graphics-usability`.
> Commands run in `snake-manager/`: `npm test`, `npm run lint`, `npm run build`.

## 1. Editing one graphic

- [x] 1.1 Copy and restore a `GraphicSlot` and one group of `GraphicStyles` in place (design D2); verify with model specs: a use with parameters, settings, a kept value, an empty slot, and that an item saved in the short form is saved as loaded after restoring
- [x] 1.2 One state in `graphic-slot` with the buttons of design D1, only in the row, which stays in view while the list or the settings scroll, and the focus; verify with specs of the scenarios "Changing a graphic", "Cancelling", "Ok", "Cancel" and "Cancel in an empty place", and of Close
- [x] 1.3 Cancel in all the walls restores only their styles; verify with a spec of "Cancel in all the walls"
- [x] 1.4 The two form controls of design D3; verify with specs that a cancelled adjustment leaves a clean section clean, that one with another edit stays unsaved, and that neither control reaches the saved JSON

## 2. One at a time

- [x] 2.1 `GraphicEditing` (design D4), provided by the section editor and `item-graphics`, with the other slots disabled and saying why; verify with specs of "Another element" and "Item"
- [x] 2.2 Wall zones: their controls disabled while a graphic is being edited; verify with a spec that no zone can be added, moved, removed, marked or resized meanwhile
- [x] 2.3 Release on folding, saving, cancelling and changing map; verify with a spec for each that the others are enabled again and what was kept or dropped
- [x] 2.4 A test's draft leaves the edit open; verify with a case in `edit-adventure.draft.spec.ts`
- [x] 2.5 A graphic accepted while another place, or the same one, is being edited; verify with specs in `graphic-slot`, without asking the model

## 3. Look

- [x] 3.1 Map graphics with the golden frame (design D5); verify with `menus.spec.ts` (two frames in a map section, one in a global one) and in the browser that its header folds it and that the header of Board definition works as before
- [x] 3.2 Pictures and headers of the four groups (design D6); verify with a spec that each has its picture
- [x] 3.3 Icons and colors of the buttons (design D7), also in My Templates, Unused Graphics, the template library, the generation dialog and the user template detail; verify with a spec that each Generate and "Create variant" has the robot, and that the contrast of Adjust is at least 4.5:1

## 4. Texts

- [x] 4.1 "color" in every text a user can read, with "grayer" and "center" (design D8), and the specs that look for them; verify with a spec that finds no British form in the texts, and that the round trip snapshot of `globalAdventure.spec.ts` is unchanged

## 5. Close

- [x] 5.1 Update `CLAUDE.md` (the golden frame, the pictures of the groups, the states of `graphic-slot`, `GraphicEditing`, the spelling); verify the text matches the code
- [x] 5.2 `npm run lint`, `npm test` and `npm run build` pass, with no new budget warning
- [x] 5.3 Look at it in the browser at about 1915, 1440 and 375 px: a section as it first opens, Map graphics open, a graphic being changed and adjusted, all the walls, a zone and an item's dialog; verify that nothing scrolls sideways and that Ok and Cancel can be reached at the end of a long list. No graphic is generated: it costs money
- [ ] 5.4 [user] Walk-through on a computer and a phone
