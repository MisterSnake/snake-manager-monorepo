# Tasks

## 1. Generation settings (needs engine 1.4.0)

- [x] 1.1 Copy the types and the schema of engine 1.4.0 to `src/app/engine/` and cover any keyword `SchemaValidator` lacks. Verify: its specs pass and one validates a section with the new keys, in and out of range.
- [x] 1.2 Add the settings and `base_color` to the section models and their owned keys (design D1). Verify: `sectionParameters.spec.ts` covers loading, saving, clearing, templated values and scope, and the round-trip snapshot does not change.
- [x] 1.3 Extend `NUMBER_FIELDS` with group, control and unit, and show the "Map generation" block with sliders and number inputs. Verify: component specs for the scenarios of "Settings by scope", "Optional settings", "Sliders" and "Number inputs", and a spec that compares the table's limits with the schema.
- [x] 1.4 Add the `base-color` component (D3). Verify: specs for `#8040C0`, a missing channel and turning it off.
- [x] 1.5 Offer the block in map-section templates too. Verify: a spec saves a template body with a setting.

## 2. Appearance check (needs engine 1.4.0)

- [x] 2.1 Add `effectiveAppearance`, the warning in the section editor and the block on saving (D4). Verify: specs for the four at 0 in one section, across sections, and by device.
- [x] 2.2 Add it to `checkConfiguration`. Verify: a spec where a template sets one of the percentages to 0, and one that reports zeros already saved.

## 3. Actions and engine variables (needs engine 1.5.0)

- [x] 3.1 Update the copies of the types and the schema to 1.5.0 and cover any new keyword. Verify: `SchemaValidator` specs accept `add_to_value` and `x: {add: ["{{map_x_dimension}}", -1]}`.
- [x] 3.2 Save actions with the new names and keep the previous ones until edited (D6). Verify: `action.spec.ts` and `action-list.component.spec.ts` cover both scenarios of "Actions saved with the previous names", and the variable registry gives the same type for both forms.
- [x] 3.3 Keep variables and calculations in every numeric field (D5). Verify: a round-trip spec with an expression in each modelled numeric field, and in the bounds of a range condition, saves the same JSON.
- [x] 3.4 Show those fields read-only with their value and a "Clear" button. Verify: component specs for a section field and an item's position.
- [x] 3.5 Make the global difficulty indexes sliders marked with the difficulty levels, leaving the level outside "Map generation". Verify: specs for where the level is, the slider limits and marks, and a larger saved value.
- [x] 3.6 Say next to the difficulty that "Map generation" settings may change it. Verify: a spec for the notice appearing and going away.

## 4. Integration

- [x] 4.1 Update `CLAUDE.md` (engine contract, section models, kept values). Verify: the files and names it mentions exist.
- [x] 4.2 Run `npm run lint`, `npm test` and `npm run build` in `snake-manager`. Verify: all pass.
- [x] 4.3 With the game's dev server running, set global settings, override some in a map and test that map. Verify: its walls, amounts and colour match, with no console errors. (Closed at the author's request.)
- [x] 4.4 Load an adventure saved before this change and save it without edits. Verify: its JSON does not change.
- [x] 4.5 [user] Deploy the site after publishing the engine release each group needs. Verify: a published adventure with a setting plays with it. (Closed at the author's request.)
