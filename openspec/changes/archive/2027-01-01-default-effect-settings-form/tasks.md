# Tasks

> `[user]` tasks are done by the user; Claude gives the steps and waits for confirmation.
> Needs engine 1.14.0 (change `default-effect-settings` of `snake-game`), at least built locally. The order across both repos is in `checklist.md`.

## 1. Contract and model (design D1, D2, D3, D7, D8)

- [x] 1.1 Copy the types, the schema and the graphics guide of engine 1.14.0 to `snake-manager` and `snake-api`; verify with the tests of both projects, which compare the copies
- [x] 1.2 The four effect places with their fields, groups, units, steps and choices in `models/defaultGraphic.ts`; verify with the spec that compares every field, limit and usual value with the schema
- [x] 1.3 `GraphicSlot` reads the game's graphic in an effect, also in an item and a zone; verify with model specs for saving, unknown keys, "Zone with only an effect" and the round-trip snapshot
- [x] 1.4 Feature `effectSettings` and its detection, apart from the styles; verify with specs for "Engine without effect settings", with a single warning
- [x] 1.5 API test: a Fruit template with a `default_graphic` in `on_eat` and its duration as a parameter is saved, published and expanded; verify it passes

## 2. Controls (design D2, D3, D4)

- [x] 2.1 `setting-row`: sliders with steps and the usual value of the place, and the choice of movement; verify with specs for "Reach with decimals", "Reach of each effect" and a kept value
- [x] 2.2 `effect-colors`, with its minimum and maximum; verify with specs for "White and blue stars" and "Limits of the list"
- [x] 2.3 `default-graphic-settings` in groups for the effects, without changes for the elements; verify with specs for "Settings of its shapes", "Turning on the fade" and "Turning a setting off"

## 3. Places (specs `graphic-assignment`; design D1, D5, D6)

- [x] 3.1 "Game's default" and Adjust in the "Effects" group, with the note about the snake crashing into itself; verify with specs for "Back to the game's crash", "Longer crash" and "One enemy", and replace the spec that says effects do not offer it
- [x] 3.2 Preview in a box of a fixed size, one redraw per frame; verify with a spec of the options given to the engine and a screenshot of "Reach of 10 cells"
- [x] 3.3 The effect of an item and of a Fruit template, with parameter marks and field names; verify with specs for "Two fruits" and "Duration as a parameter"
- [x] 3.4 The crash effect of a wall zone; verify with a scenario spec that saves "Zone with only an effect"
- [x] 3.5 Problems of the configuration check in the settings of an effect; verify with specs for "Out of range" and "Setting with a game value"
- [x] 3.6 Update `CLAUDE.md`; verify the text matches the code

## 4. Integration

- [x] 4.1 Lint, tests and build of both projects, and screenshots of the settings of a wall crash and of eating at about 1915 px and on a phone; verify all pass
- [x] 4.2 [user] With both dev servers: a long crash with white and blue stars, a green crash for one enemy, two fruits with different effects, a zone with its own crash; test the map as desktop and as mobile
