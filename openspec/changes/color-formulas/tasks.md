# Tasks

> `[user]` tasks are done by the user; Claude gives the steps and waits for confirmation.
> Needs engine 1.10.0 (`engine-color-formulas`). The order of everything is in `checklist.md`.

## 1. Contract and API (specs `graphic-templates`, `graphic-generation`, design D5)

- [x] 1.1 Copies of the schema (both projects), the types and the graphics guide of 1.10.0; verify with the tests that compare the copies and the versions, and the one that checks the validator knows every keyword
- [x] 1.2 Defaults of a colour parameter as a variable or a formula, and the generated colour only in walls; verify with API tests for "Formula as the default of a colour parameter", on creation and on publication
- [x] 1.3 `generation/instructions.md`: when a wall should use the generated colour, and formulas for secondary colours; verify with a test of a hand-written answer for "Stone wall" (no paid request)
- [x] 1.4 A wall with the generated colour in `scripts/sample-graphics.json`; verify the API tests and the editor's specs that use it pass

## 2. Model and control (spec `color-formulas`, design D1 to D3)

- [x] 2.1 `ColorFormula`: load, save, limits and kept values; verify with model specs for "Starting colour and steps", "Kept formulas" and a comparison of the limits with the schema
- [x] 2.2 `resolverColor` through `EngineLoaderService.loadGraphicsTools`, and `colorFormulas` in `ENGINE_FEATURES`; verify with specs for an engine with it, an older one and none
- [x] 2.3 `color-value`: start, steps, amounts and sample; verify with component specs for "Steps offered", "Amount of a step", "Generated colour only for walls" and "Sample of the result"
- [x] 2.4 Keyboard use and labels of the steps, and its look at about 1915 px and on a phone; verify with a spec for the focus after adding, moving and removing, and screenshots

## 3. Parameters of the graphics (specs `graphic-templates`, `graphic-assignment`, design D4, D6)

- [x] 3.1 `graphic-parameters` with `color-value`, and `graphicControls` with the type of the graphic and defaults that are formulas; verify with specs for "Trying a formula" and "Formulas in the parameters of a chosen graphic"
- [x] 3.2 Previews and board with the generated colour, and the note outside an adventure; verify with specs for "Generated colour on the board" and My Templates
- [x] 3.3 Conversion, publication and variants of a graphic with a formula as a default; verify with specs that it is kept in each one
- [x] 3.4 The configuration check and the warning about an older engine; verify with specs for the generated colour in an item and for "Older engine"
- [x] 3.5 Update `CLAUDE.md`; verify the text matches the code

## 4. Integration

- [x] 4.1 Lint, tests and build of both projects; verify all pass
- [x] 4.2 [user] With both dev servers: a wall graphic in the generated colour with two steps, on two maps of different colours, and test them

## 5. Lighten with a colour (spec `color-formulas`, design D1; engine group 7)

- [x] 5.1 The step and the copies of the contract; verify with a spec for "Lighten with green", the comparison with the schema, and the tests, lint and build of both projects
