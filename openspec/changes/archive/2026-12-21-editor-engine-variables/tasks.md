# Tasks

## 1. Shared expression

- [x] 1.1 Move `NumericExpression` and `numeric-node` out of the condition editor (design D1). Verify: the condition specs pass with only their imports changed.
- [x] 1.2 Add `models/engineVariables.ts` with the variables, their labels and moments (D2). Verify: specs for the three scenarios of "Variables offered per field", and one that compares the names with the schema copy.
- [x] 1.3 Add engine variables to the expression: load, save, summary, unknown names. Verify: specs for "Summary of a calculation" and "Unknown variable".

## 2. Numeric fields

- [x] 2.1 Create the `numeric-value` component (D3). Verify: component specs for the scenarios of "Number, variable or calculation" and "Calculations", including keyboard use and labels.
- [x] 2.2 Use it in the section fields and generation settings, with expressions in their models (D4). Verify: section specs save a variable and a calculation in each group, and going back to a number brings the slider back.
- [x] 2.3 Use it in amounts, board size, enemy amounts, item limit and repetitions. Verify: specs with an expression in one bound and a number in the other.
- [x] 2.4 Use it in item position, item effects and strategies. Verify: specs for "Last column" and for an item's score, and templates of those types keep working.
- [x] 2.5 Remove the read-only display and its "Clear" button where the field is now editable. Verify: the round-trip specs of `editor-generation-settings` still pass.

## 3. Board

- [x] 3.1 Draw calculated positions (D5) and add the note in the fruit list. Verify: specs for both scenarios of "Calculated positions on the board", a change of width, and a result outside the board.

## 4. Conditions and actions

- [x] 4.1 Offer engine variables, "On mobile" and calculated range limits in conditions (D6). Verify: `condition.spec.ts` and the condition editor specs cover the three new scenarios, and saved conditions do not change on load and save.
- [x] 4.2 Accept variables and calculations in actions. Verify: action specs for the three new scenarios, and the variable registry gives them the type number.

## 5. Engine version

- [x] 5.1 Warn once when the engine is older than 1.5.0 and the adventure uses variables. Verify: `engine-loader.service.spec.ts` and an editor spec for "Older engine".

## 6. Integration

- [x] 6.1 Update `CLAUDE.md`: the expression model, the list of variables and its check on each engine release. Verify: the files and names it mentions exist.
- [x] 6.2 Run `npm run lint`, `npm test` and `npm run build` in `snake-manager`. Verify: all pass.
- [x] 6.3 With the game's dev server running, build from the interface an item in the last column, fruits by level, an item that appears at 100 points and an action that adds the level, then test the map. Verify: each behaves as shown in the editor, with no console errors.
- [x] 6.4 [user] Deploy the site after publishing engine 1.5.0. Verify: a published adventure with a calculation plays with it.

## 7. Refinements while using it

- [x] 7.1 Take numbers only in maps to complete, lives, game speed, difficulty and the settings of "Automatic Map Generation" (increase per level excepted); keep a loaded calculation read-only with "Clear" (D7). Verify: `generation-settings.spec.ts` scenarios "Number only" and "Only one setting takes a calculation".
- [x] 7.2 Offer only Number and Calculation, keep "On mobile" out of numbers, and call the engine's values "game values" (D3). Verify: `numeric-value.component.spec.ts`, and a search shows no user-visible "variable" for `{{name}}` values.
- [x] 7.3 Calculations in the channels of the base colour (D8). Verify: the "base colour channels" specs.
- [x] 7.4 Default marks on every slider that has a game default (D9). Verify: the default mark specs for each slider, by difficulty and device.
- [x] 7.5 Order and equal gaps of the section editor; board dimensions as a card; "Automatic Map Generation" renamed. Verify: `section-parameters.component.spec.ts`, and the order seen in the editor.
- [x] 7.6 Collapsible templates, read-only names while collapsed, loaded ones collapsed and a new one open. Verify: `templates.scenarios.spec.ts`.
- [x] 7.7 Map section templates: Save and Cancel shown on a real edit only, and the body applied on saving (D10). Verify: `templates.scenarios.spec.ts` and `edit-adventure-parameters.component.spec.ts`.
- [x] 7.8 Run `npm run lint`, `npm test` and `npm run build`. Verify: all pass.
