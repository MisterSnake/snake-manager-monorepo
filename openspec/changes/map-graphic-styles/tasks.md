# Tasks

> `[user]` tasks are done by the user; Claude gives the steps and waits for confirmation.
> Needs engine 1.9.0 (`engine-graphic-styles`), at least its schema, types and guide.

## 1. Contract with the engine (specs `engine-integration`, `graphic-templates`, design D6, D7)

- [ ] 1.1 Copy the schema (editor and API), the types and the graphics guide of 1.9.0; verify the tests that compare the copies and their versions pass, and that the validator knows every keyword
- [ ] 1.2 API tests for a graphic template with `beveled_block`, the new sphere keys and a colour parameter in them: create, publish and expand; verify they pass, fixing what they find
- [ ] 1.3 Generation instructions for the new shape and `keep_graphic_defaults`; verify with the tests of the prompt and an answer written by hand that uses both, without paid calls
- [ ] 1.4 Feature `styles` in `ENGINE_FEATURES` and its detection; verify with specs for "Older engine"
- [ ] 1.5 The two background variables in `models/engineVariables.ts` with their moment; verify the spec that compares the names with the schema passes

## 2. Model (spec `map-graphic-styles`, design D1)

- [ ] 2.1 `GraphicStyles` inside `SectionGraphics`, with kept values and unknown keys; verify with model specs for "Optional styles" and "Kept style values"
- [ ] 2.2 Background colour and variation in `SectionParameters`; verify with model specs and the round trip snapshot of `globalAdventure.spec.ts`
- [ ] 2.3 Styles in effect by map and device, with the section's unsaved ones; verify with specs for a map over the global section, a device section and a profile

## 3. Editor (specs `map-graphic-styles`, `generation-settings`, design D2 to D4)

- [ ] 3.1 "Same colours" or "Separate colours", with the background's fields; verify with component specs for "Background apart from the walls" and "Separating does not change the look"
- [ ] 3.2 `light-colors` and `bevel-composition`; verify with component specs: add, edit, reorder and remove with the keyboard too
- [ ] 3.3 "Styles" group with its settings, inherited values and samples; verify with specs for the three styles and "Inherited"
- [ ] 3.4 Count and summary of the card, parameter marks (`data-param-field`) and names (`fieldLabel`) of the new fields; verify with specs for "Background and a style" and for choosing the softness as a parameter in a map section template
- [ ] 3.5 Update `CLAUDE.md`; verify the text matches the code

## 4. Previews and board (specs `graphic-templates`, `graphic-assignment`, design D5)

- [ ] 4.1 Styles in `graphic-preview`, `default-graphic` and the previews of the lists; verify with specs for "Styles in the preview"
- [ ] 4.2 Styles in the board's pictures; verify with specs for "Walls with a style", and that `walls.component.behavior.spec.ts` still passes

## 5. Integration

- [ ] 5.1 Lint, tests and build of both projects; verify all pass
- [ ] 5.2 Look at the card, at about 1915 px and on a phone, with every group open; verify with screenshots
- [ ] 5.3 [user] With both dev servers: separate the background, set lights, a bevel and transparent walls, and test the map as desktop and mobile
- [ ] 5.4 [user] Open and save an existing adventure without touching these settings, and confirm it looks the same in the game
