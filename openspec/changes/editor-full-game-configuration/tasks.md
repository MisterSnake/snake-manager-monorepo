# Tasks

> Cross-repo order: see `checklist.md` in this folder. The engine part (schema and resolver, engine API 1.3.0) lives in a companion change in the private game repo, created when its turn comes in the checklist.
> `[user]` tasks are done by the user; Claude gives the steps and waits for confirmation.
> Branch: `features/editor-full-game-configuration`.

## 1. Templates are never lost (no engine change needed)

- [x] 1.1 Shared guard in `utils.ts` that recognises a template use (`template`, `base_template`, `t_complement`, `t_random_order`) and a `TemplateUse` model (name, parameters, overrides, base flag) that loads and saves it verbatim (design D4); verify with unit tests in `utils.spec.ts` covering the four forms and that the saved value deep-equals the loaded one
- [x] 1.2 Every existing model checks the guard before its `num` / `bool` / `str` reads and keeps a templated value raw, saved unchanged; verify with round-trip specs in `globalAdventure.spec.ts` for both scenarios of "Template references in modelled keys are kept" and for a templated value in each model (`game_speed`, `fruit_required`, `dimensions`, an enemy's `direction`, a fruit's `x`)
- [x] 1.3 A field with a raw templated value is shown read-only with a "set by template" badge in its current editor; verify with component specs for the number editor and the quantity editor
- [x] 1.4 Update the MODIFIED round-trip scenarios in `globalAdventure.spec.ts` (graphics next to edited keys, `appearance` and `future_option` globally); verify `npm test` passes and the existing snapshot is unchanged

## 2. One parameter-section model

- [x] 2.1 Extract `SectionParameters` from `MapParameters` and `AdventureGlobalParameters` (design D5): shared keys in the base, `difficulty`/`lives`/`finish_game_when` only global, `walls` and what depends on it only per map, each class with its own `OWNED_KEYS`; verify the round-trip snapshot is unchanged and `npm test` passes
- [x] 2.2 Shared section editor component used by `edit-adventure-parameters` and `edit-map-parameters`, showing each field only at the scopes of spec `game-parameters`; verify with specs for the global and the map scope (fields present and absent) and `walls.component.behavior.spec.ts` still passing

## 3. Scalar parameters (spec `game-parameters`)

- [x] 3.1 `lives` in global sections; verify with model and component specs for "Setting lives" and "Not offered per map"
- [x] 3.2 `snake.size` in global and map sections, merged with the drawn head and tail; add `size` to the snake model's `OWNED_KEYS`; verify "Size next to a drawn snake" with a model spec and a board behaviour spec
- [x] 3.3 `limit_item_quantity` model and editor (no limit, automatic, maximum, by weight); verify the two scenarios and a load-save round trip of every engine form (`n`, `true`, `false`, `{max: n}`, `{max: true}`, `{use_weight: true}`)
- [x] 3.4 Global `fruit_required`, `simultaneous_fruits` and enemy quantities through the shared section; verify "Global fruit required" and "Board keys stay per map"
- [x] 3.5 Update `CLAUDE.md` ("Frontend configuration models"): `SectionParameters`, the scope of each key; verify the text matches the code

## 4. Placement failure strategies (spec `item-placement-failure`)

- [x] 4.1 Models for the strategy list, search strategy and give-up strategy, accepting one strategy or a list on load, keeping unknown keys; verify every scenario of the spec at model level plus a round trip of the engine's documented default list
- [x] 4.2 Strategy list editor (add, reorder, remove, single vs separate margins) in sections and in each fruit-list item; verify with component specs for "Map default", "Empty list" and "Separate margins"
- [x] 4.3 Inherited strategies shown read-only when a list is empty (item → map → global → engine default); verify "Item inheriting the map's list"

## 5. Variables and events (spec `game-variables`)

- [x] 5.1 `Action` model and action list editor (scope, name, value, repeat; per-event default shown); verify the "Actions" scenarios with model and component specs
- [x] 5.2 `on_start`, `on_finish` and `on_die` actions in the shared section, keeping the two `on_die` options; add the keys to `OWNED_KEYS`; verify the "Map events" scenarios and that existing `on_die` round trips are unchanged
- [x] 5.3 Variable registry (design D7) over the model and raw templated values, with types, uses and type conflicts; verify with unit tests for "Suggesting a name", "Name used with two types" and "Variable in an item archetype"
- [x] 5.4 Rebuild `findGlobalVariables` on the registry; verify every existing `find-global-variables.spec.ts` case still passes unchanged
- [x] 5.5 Name suggestions in every variable name field; verify with a component spec

## 6. Conditions (spec `item-conditions`)

- [x] 6.1 `Condition` and `NumericExpression` models (design D6), unknown keys kept, unreadable nodes kept raw; verify every scenario of the spec at model level and a round trip of the conditions in the engine reference's full example
- [x] 6.2 Recursive condition builder (add, remove, reorder, replace keeping children, range validation, collapsed summary); verify "Turning all-of into any-of", "Range without bounds" and "Collapsed condition" with component specs
- [x] 6.3 Condition editor on each fruit-list item; verify "Key and not hurt" end to end (build in the UI, save, check the JSON)

## 7. Item behaviour (spec `item-behaviour`)

- [x] 7.1 Models for `on_put`, `on_eat`, `enable_repeat` and the queue mode, added to the fruit item's `OWNED_KEYS`; verify every scenario of the spec at model level, including defaults left out of the saved item; switch the round-trip spec "keeps graphics next to edited keys" from editing the item's position to editing its score
- [x] 7.2 Item behaviour editor in `fruit-list-detail` (effects, repetition with one trigger at a time, actions, queue mode only with a condition, warning for `continue_with_secuency: false`); verify with component specs and that `walls.component.behavior.spec.ts` still passes ("Item edits keep the item's place and position")
- [x] 7.3 Update `CLAUDE.md` (models and component communication) for items, strategies, actions and conditions; verify the text matches the code

## 8. Engine 1.3.0 contract (needs checklist step 4)

- [x] 8.1 Copy `snake-engine.d.ts` and the schema from the game's 1.3.0 release into `app/engine/`; verify `npm run lint` and the build pass
- [x] 8.2 `EngineLoaderService` exposes the schema and the resolver, gated on 1.3.0, with the single warning and degraded mode of design D9; verify with specs against fake engines reporting 1.2.0 and 1.3.0 ("Engine unavailable")
- [x] 8.3 Schema validation before saving (resolved maps against the schema, template bodies against a partial form), errors shown next to the field and never blocking a draft; verify "Invalid value" with a spec
- [x] 8.4 Update `CLAUDE.md` ("Game engine contract"): schema, resolver, 1.3.0 minimum for templates and validation; verify the text matches the code

## 9. Templates (spec `configuration-templates`)

- [x] 9.1 Template library model and editor per section (name uniqueness, type from the schema in `_editor.kind`, body edited with the type's editor, "mark as parameter" with default); verify "Item archetype with a parameter", "Duplicate name" and "Choosing a type"
- [x] 9.2 "Based on template" in strategies, items, condition nodes, actions and map sections, filtered by type and visibility, with parameter fields and top-level overrides; verify "Archetype with override", "Only matching types" and "Visibility"
- [x] 9.3 Resolved previews through the engine's resolver, per device; verify "Preview of an archetype" and "Region per device" with a fake resolver
- [x] 9.4 Device-specific values: template use in the value kinds (number, quantity, axis position) of nested item fields; verify "Region per device" end to end
- [x] 9.5 Map profiles; verify "Boss maps"
- [x] 9.6 Template-based items on the board at their resolved position, `t_repeat` badge, shuffle switch (design D8); verify "Five copies" and "Shuffling on" with model and behaviour specs
- [x] 9.7 Untyped templates and `base_template` uses read-only, with "give it a type" when the body fits; delete and rename with the list of uses; verify "Hand-written template" and "Renaming"
- [x] 9.8 Update `CLAUDE.md` with templates in the editor (`_editor.kind`, supported places, preservation); verify the text matches the code
- [x] 9.9 An item can be based on several templates, in order (`t_complement`), with the add control relabelled "Combine with another template" once one is used; verify "Combining templates"

## 10. Integration

- [x] 10.1 Full check with the game's dev server running engine 1.3.0: `npm test`, `npm run lint` and `npm run build` pass
- [x] 10.2 [user] Walk-through at `:4200`: rebuild the engine reference's full example in the editor without writing JSON (lives, a generated map with quantities, a custom map with an item that counts, a repeating item and a conditional item outside the queue); save and compare the JSON; then add an item archetype, a failure-strategy template and a desktop/mobile template; play the adventure and test a map using them
