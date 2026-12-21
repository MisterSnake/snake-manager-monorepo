# Tasks

## 1. Shared expression

- [ ] 1.1 Move `NumericExpression` and `numeric-node` out of the condition editor (design D1). Verify: the condition specs pass with only their imports changed.
- [ ] 1.2 Add `models/engineVariables.ts` with the variables, their labels and moments (D2). Verify: specs for the three scenarios of "Variables offered per field", and one that compares the names with the schema copy.
- [ ] 1.3 Add engine variables to the expression: load, save, summary, unknown names. Verify: specs for "Summary of a calculation" and "Unknown variable".

## 2. Numeric fields

- [ ] 2.1 Create the `numeric-value` component (D3). Verify: component specs for the scenarios of "Number, variable or calculation" and "Calculations", including keyboard use and labels.
- [ ] 2.2 Use it in the section fields and generation settings, with expressions in their models (D4). Verify: section specs save a variable and a calculation in each group, and going back to a number brings the slider back.
- [ ] 2.3 Use it in amounts, board size, enemy amounts, item limit and repetitions. Verify: specs with an expression in one bound and a number in the other.
- [ ] 2.4 Use it in item position, item effects and strategies. Verify: specs for "Last column" and for an item's score, and templates of those types keep working.
- [ ] 2.5 Remove the read-only display and its "Clear" button where the field is now editable. Verify: the round-trip specs of `editor-generation-settings` still pass.

## 3. Board

- [ ] 3.1 Draw calculated positions (D5) and add the note in the fruit list. Verify: specs for both scenarios of "Calculated positions on the board", a change of width, and a result outside the board.

## 4. Conditions and actions

- [ ] 4.1 Offer engine variables, "On mobile" and calculated range limits in conditions (D6). Verify: `condition.spec.ts` and the condition editor specs cover the three new scenarios, and saved conditions do not change on load and save.
- [ ] 4.2 Accept variables and calculations in actions. Verify: action specs for the three new scenarios, and the variable registry gives them the type number.

## 5. Engine version

- [ ] 5.1 Warn once when the engine is older than 1.5.0 and the adventure uses variables. Verify: `engine-loader.service.spec.ts` and an editor spec for "Older engine".

## 6. Integration

- [ ] 6.1 Update `CLAUDE.md`: the expression model, the list of variables and its check on each engine release. Verify: the files and names it mentions exist.
- [ ] 6.2 Run `npm run lint`, `npm test` and `npm run build` in `snake-manager`. Verify: all pass.
- [ ] 6.3 With the game's dev server running, build from the interface an item in the last column, fruits by level, an item that appears at 100 points and an action that adds the level, then test the map. Verify: each behaves as shown in the editor, with no console errors.
- [ ] 6.4 [user] Deploy the site after publishing engine 1.5.0. Verify: a published adventure with a calculation plays with it.
