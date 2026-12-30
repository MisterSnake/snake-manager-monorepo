## Why

"Map graphics" is one of the menus authors use most, but it looks like any other, its groups are plain bars, and the buttons of each graphic look alike. While a graphic is being chosen or adjusted, every other button stays available, and an adjustment cannot be undone on its own.

## What Changes

- "Map graphics" stands out with the frame of "Board definition", in map and global sections.
- The groups Elements, Walls, Effects and "Colors and styles" have a picture and a stronger header. The pictures are their own, given by the user.
- Every button that asks the AI for a graphic has a robot icon. Change, Choose and Adjust have icons of their own, and Adjust is no longer gray.
- While a graphic is being chosen, only a prominent Cancel is shown in place of its buttons.
- While a graphic is being adjusted, Ok and Cancel replace its buttons. Ok closes the settings and keeps the changes, unsaved; Cancel puts back what there was.
- Only one graphic of a section is edited at a time: the buttons of the others, and those that change the wall zones, are disabled meanwhile.
- The texts of the editor say "color", not "colour".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `adventure-editor`: the golden frame is no longer only for Board definition.
- `graphic-assignment`: the states of a graphic's buttons, undoing an adjustment, one edit at a time, and the spelling of the quoted texts.
- `site-theme`: pictures of the groups of Map graphics, icons of the graphic buttons, and spelling.
- `graphic-generation`: the AI icon.
- `map-graphic-styles`: the spelling of the quoted texts.

## Impact

- Only `snake-manager/`: `graphic-slot`, `section-graphics`, `wall-zones`, `item-graphics`, `section-parameters`, `template-library`, the pages with a Generate button, `theme.css`, the texts and their specs, and `CLAUDE.md`.
- No change in the engine, the API or the saved JSON. No new dependency: the icons are in Font Awesome Free, already installed.
