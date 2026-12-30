# Tasks

> `[user]` tasks are done by the user; Claude gives the steps and waits for confirmation.
> Needs `color-formulas` and engine 1.10.0. The order of everything is in the `checklist.md` of `color-formulas`.

## 1. Colours of the map (specs `color-formulas`, `generation-settings`, `map-graphic-styles`, design D1 to D3)

- [x] 1.1 Starting colours of each place in the model, and the moments of the background's fields; verify with specs for "Starting colours of each place" and a comparison with the schema
- [x] 1.2 Base colour and background with `color-value`, keeping the calculated channels; verify with specs for "A hue per level", "Background made from the map" and the existing ones of `base-color`
- [x] 1.3 Colours being edited, evaluated by the engine, in the samples, the previews and the board; verify with specs for "Previews of a formula" and for two quick edits in a row
- [x] 1.4 Round trip of sections with formulas, and without them; verify with the round trip snapshot

## 2. Styles (spec `map-graphic-styles`, design D4)

- [x] 2.1 Lights and tints with formulas, saved as before without them; verify with specs for "Light in the map's colour" and "Fixed light"
- [x] 2.2 Colour of all the walls, with the generated colour and its message; verify with specs for "Greyer walls" and "On the board"

## 3. The game's graphics (spec `graphic-assignment`, design D1, D5)

- [x] 3.1 Colours of the snake, the enemies and the fruit, also in the item dialog and a Fruit template, with their parameter marks; verify with specs for "Snake that contrasts" and a parameter picked in a colour with steps
- [x] 3.2 Colour and tints of a wall zone; verify with specs for a zone with the generated colour
- [x] 3.3 Update `CLAUDE.md`; verify the text matches the code

## 4. Integration

- [x] 4.1 Lint, tests and build, and screenshots of "Map graphics" at about 1915 px and on a phone; verify all pass
- [ ] 4.2 [user] With both dev servers: a hue per level, a background made from the map, a snake that contrasts and greyer walls, on two maps, and test them as desktop and mobile

## 5. Lights that only lighten (spec `map-graphic-styles`, design D6; engine task 6)

- [x] 5.1 Copies of the schema, the types and the guide; verify with the tests of both projects
- [x] 5.2 The way of mixing in the model and in each light's row, and the engine version it needs; verify with specs for "New light", "Light saved before" and "Older engine", and "Pale eyes" with the real engine
- [x] 5.3 Lint, tests, build and screenshots at about 1915 px and on a phone; verify all pass
- [x] 5.4 "Only lightens" as the default, also for saved lights (user, 2026-12-30); verify with the specs of 5.2 and 5.3 again

## 6. Outline of the walls (spec `graphic-assignment`, design D7; engine group 8)

- [x] 6.1 "Outline colour" for all the walls and for a zone; verify with specs for "Green outline", "Shade of its own wall" and the comparison with the schema, and "Outline of a zone" on the real page
- [x] 6.2 Lint, tests, build and screenshots; verify all pass

## 7. One name for the map's colour (spec `graphic-assignment`, design D8)

- [x] 7.1 Cards "Map's colour" and "Background", what uses the colour, the samples and the name in the summary, the parameters and the warnings; verify with specs for "Background with its own colours", "Walls with a graphic", "Colour of the walls beside the map's" and "Background made from it"
- [x] 7.2 Lint, tests, build and screenshots; verify all pass

## 8. Tints that only lighten (spec `map-graphic-styles`, design D6; engine group 9)

- [x] 8.1 Three things a tint can do; verify with specs for "Tint that only lightens" and "Usual bevel"
- [x] 8.2 Lint, tests, build and screenshots; verify all pass
