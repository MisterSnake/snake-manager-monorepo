## Context

`graphic-slot` is the one control for the graphic of a place: elements, walls, effects, each wall zone and an item's two places. It edits its `GraphicSlot` in place, so the previews, the board and a map test follow each edit at once. The settings of all the walls are not in the slot but in `graphic_styles.walls`, shown through `settingsPanel`. Each slot keeps its own `choosing` and `adjusting`, and knows nothing of the others.

## Goals / Non-Goals

**Goals:** clear states for a graphic's buttons, an adjustment that can be undone, one edit at a time, and a "Map graphics" menu that stands out.

**Non-Goals:** changes in what can be adjusted, renaming classes, ids or variables spelled "colour", and correcting the spelling of all the specs.

## Decisions

### D1. States of the buttons

| State | Buttons |
|---|---|
| Idle | Choose or Change, Generate, Adjust or Preview, Clear (each where it is offered today) |
| Choosing | Cancel |
| Adjusting | Ok, Cancel |
| Previewing (a graphic without parameters) | Close |

- The buttons of the state are in the row, in the place of the others, and only there (the user did not like them repeated below, 2026-12-30). The list or the settings can be longer than the screen, so the row stays in view while they scroll.
- `choosing` and `adjusting` become one state, so both can never be open.
- Opening moves the focus to the first button of the new state; closing gives it back to the button that opened it.

### D2. Cancel restores a copy

Edits stay live. Opening Adjust takes a copy of the slot (use, settings, kept value) and, for all the walls, of the `walls` group of the styles. Cancel writes the copy back into the same objects and emits `changed`, so the previews and the board follow. Only that group of the styles is restored, because the others can be edited meanwhile.

*Alternative:* editing a copy and applying it on Ok. Rejected: the board and the other previews would not follow the edit, as the specs ask.

### D3. The section is not left unsaved by a cancelled adjustment

The section's form gets two controls that are never saved: one for `markEdited()` and one for the open adjustment. An adjustment marks the second one dirty; Ok passes the mark to the first, and Cancel makes the second pristine, with which Angular works out the state of the form again from its controls. So edits made elsewhere meanwhile still count, and a section that had none is clean again.

This covers the places of a section and its wall zones. In an item or a template's body the value is restored too, but the section can stay marked, because those edits arrive through other editors that only say "changed".

### D4. One edit at a time

`GraphicEditing`, a small injectable, holds the slot being edited and its label in a signal. `SectionParametersComponent` and `ItemGraphicsComponent` provide it, so a section, an item (or the body of an Item template) and a nested map-section template each have their own.

- Choosing, adjusting and previewing take it. While it is taken, the other slots disable all their buttons, also "Clear" of a value kept read-only; `wall-zones` disables adding, removing, moving, marking and "Customize here", and the ranges of the zones.
- What is disabled says why ("Finish editing Snake head first"), in a `title` on the element around the buttons, because a disabled button shows none in every browser, and in their accessible description.
- The groups and the menu can still be folded. That destroys the slot, which releases the lock and keeps the changes, as Ok.
- Saving the section ends the edit as Ok, and cancelling the section drops it. A draft for a map test does neither: the test plays what is on the screen.
- Generate does not take it, because its dialog can be closed while it works. A graphic accepted for another place is used there and leaves the open edit alone; one accepted for the place being edited replaces its graphic and closes the edit.

### D5. The frame

"Map graphics" uses `sb-menu--hero` instead of `sb-menu`: it takes the whole line, open or closed, with its picture in the sizes of the board's. Its header is a folding button, so the rules made for the board's switch must not reach it, and its summary, arrow and focus mark need light colors on the dark header.

*Alternative:* another color for the frame. Rejected: the user asked for it to stand out as Board definition does.

### D6. Pictures of the groups

| Group | Picture |
|---|---|
| Elements | `graphic-elements` |
| Walls (with the zones) | `graphic-walls` |
| Effects | `graphic-effects` |
| Colors and styles | `graphic-styles` |

The user named "Wall zones", which are inside Walls: the picture goes to that group. "Colors and styles" gets one too, so it is not the only one without. The header has the picture on a colored tile, the title in the display font and the summary below. The first version used existing pictures; the user gave the final ones on 2026-12-30.

### D7. Icons and colors of the buttons

| Button | Icon | Look |
|---|---|---|
| Generate, Generate a graphic, Create variant | `fa-robot` | as today |
| Change | `fa-right-left` | as today |
| Choose | `fa-images` | as today |
| Adjust | `fa-sliders` | solid night blue |
| Preview | `fa-eye` | solid night blue |
| Ok | `fa-check` | `sb-btn sb-btn--sm sb-btn--green` |
| Cancel, Close | `fa-xmark` | `sb-btn sb-btn--sm sb-btn--navy` |

Red stays for what deletes. Icons are `aria-hidden`; the texts stay.

### D8. Spelling

Only what a user can read changes: texts, tooltips and accessible names, also "greyer" and "centre". JSON keys were already "color". A spec looks for the British forms in the texts of the models and templates, so new ones do not come back.

## Risks / Trade-offs

- [The lock is left taken and nothing can be edited] → it is released when the slot is destroyed, replaced, saved or cancelled; a spec covers each.
- [Two golden frames make each one stand out less] → accepted by the user; they are in different groups, with the fields between them.
- [Specs that look for the changed texts or for the only golden frame] → updated in the same task that changes them.
- [A test's draft ends the edit or loses the copy] → a case in `edit-adventure.draft.spec.ts`.

## Migration Plan

Only the site is deployed. To go back, deploy the previous version: nothing saved changes.

## Open Questions

None.
