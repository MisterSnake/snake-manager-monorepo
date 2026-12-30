# Tasks

> `[user]` tasks are done by the user; Claude gives the steps and waits for confirmation.
> Needs `map-graphic-styles` and engine 1.9.0.

## 1. Model (spec `graphic-assignment`, design D1, D5)

- [x] 1.1 `DefaultGraphicSettings` and the third state of `GraphicSlot`, with the settings of each place; verify with model specs for reading, saving, kept and unknown settings, and the round trip snapshot
- [x] 1.2 A zone with the game's walls is complete, and detection of the engine feature; verify with specs for "Zone without settings" and an older engine
- [x] 1.3 API tests for a Fruit template with a `default_graphic` and a parameter in it: save, publish, expand; verify they pass, fixing what they find (adventures dropped empty objects: design D6)
- [x] 1.4 Problems of the configuration check by setting; verify with a spec for a softness out of range

## 2. Choosing and adjusting (spec `graphic-assignment`, design D2, D3)

- [x] 2.1 "Game's default" in the chooser and in `graphic-value`; verify with component specs for "Choosing the game's graphic", and that effects do not offer it
- [x] 2.2 Settings of each place, with their starting values and inherited ones; verify with specs for "Adjusting the game's graphic" and "Settings left to the game"
- [x] 2.3 The Walls place opens the style of the walls; verify with a spec for "From the Walls place"
- [x] 2.5 Settings and colour of all the walls in the Walls place, out of "Styles" (asked by the user in the walk-through); verify with specs for "From the Walls place" and "Colour of the walls", and a screenshot
- [x] 2.6 Message in the colour and the variation of the walls while a graphic sets their look (asked by the user in the walk-through); verify with a spec for "Walls with a graphic" and a screenshot
- [x] 2.7 The walls out of "Elements", above the zones in the group "Walls" (asked by the user in the walk-through); verify with a spec for "Group of the walls" and a screenshot
- [x] 2.8 "Walls and background", its colours and the styles in one group, "Colours and styles", after "Effects" (asked by the user in the walk-through); verify with a spec for "Group of the colours" and a screenshot
- [x] 2.9 Colours as a card for the walls and one for the background, with samples, one notice and the channels folded (asked by the user in the walk-through); verify with specs for "Background with its own colours", "Inherited background" and "Colour with a calculation", and a screenshot
- [x] 2.10 A colour of all the walls apart from the map's, `graphic_styles.walls.color` (decided by the user in the walk-through; added to engine 1.9.0, not released yet); verify with specs of both repos and a screenshot
- [x] 2.4 Settings of the snake and the enemies on the board; verify with specs of the board's pictures

## 3. Items and zones (spec `graphic-assignment`, design D3, D4)

- [x] 3.1 The game's fruit in the item dialog, a Fruit template and the item's row, with parameter marks and names; verify with specs for "Game's fruit in one item"
- [x] 3.2 The game's walls in a zone, and on the board; verify with specs for "Default walls in a zone"
- [x] 3.4 Colour of the pupils of the head and the enemies (asked by the user in the walk-through; added to engine 1.9.0, not released yet); verify with specs of both repos and a screenshot
- [x] 3.3 Update `CLAUDE.md`; verify the text matches the code

## 4. Integration

- [x] 4.1 Lint, tests and build of both projects, and screenshots of the settings at about 1915 px and on a phone; verify all pass
- [x] 4.2 [user] With both dev servers: a blue snake, a faster enemy, two fruits of different colours, a red wall zone, and test the map as desktop and mobile
