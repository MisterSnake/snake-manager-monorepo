# Tasks

## 1. Engine contract

- [ ] 1.1 [user] Release engine 1.6.0 (the engine's own change). Verify: `/play/engine/snake-engine.js` reports `VERSION_API` 1.6.0 locally.
- [ ] 1.2 Copy the engine's `snake-engine.d.ts` and `snake-engine.schema.json` into `src/app/engine/`. Verify: `npm run lint` and `npm test` pass, and the spec that compares `engineVariables.ts` names with the schema still passes.

## 2. Model

- [ ] 2.1 Add the new kinds and `OPERATION_SLOTS` to `NumericExpression`: `load`, `setKind`, `invalid`, `getSnakeParams` and `clone` (design D1, D2). Verify: `numericExpression.spec.ts` round-trips each operation of the engine's acceptance scenarios, keeps a malformed one raw, and covers "From a sum to a rounding" and "Smallest of one value".
- [ ] 2.2 Write the summaries (D5). Verify: specs for the summary scenarios of `engine-variables-editing`, one per operation.
- [ ] 2.3 Add the `restricted` mode to `Condition` and `if` with `when` (D4). Verify: specs for loading an `if` with an allowed condition and one with an author's variable (kept raw), and `npm run lint` passes with the import cycle.
- [ ] 2.4 Evaluate the new operations in `evaluateKnown` (D6). Verify: a spec with the engine's scenarios that need only level and board size, and "Rounded down" and "Position with If" of "Calculated positions on the board".
- [ ] 2.5 Snapshot an adventure with every new operation in `globalAdventure.spec.ts`. Verify: load then save gives the same JSON.

## 3. Editors

- [ ] 3.1 Group the kinds in the selectors of `numeric-value` and `numeric-node`, and edit each operation's slots with their labels (D1, D3). Verify: `numeric-node` and `numeric-value` specs for "Kept between" and for the groups shown at the root and in a term.
- [ ] 3.2 Edit the condition of "If" with the condition editor in `restricted` mode (D4). Verify: specs for "Speed by device", "What the condition offers" and "Loaded condition the game does not accept".
- [ ] 3.3 Remove `numberOnly` from game speed (D7). Verify: specs for "Number only" and "Game speed by level", and game speed does not offer "Board width".
- [ ] 3.4 Accept the new operations in the numbers of conditions. Verify: the spec of "Bound with a new operation" (`item-conditions`).
- [ ] 3.5 Update `templated-badge/describe-value.ts` for the new kinds. Verify: a loaded raw operation shows "Saved unchanged", and an editable one its summary.

## 4. Engine version and warnings

- [ ] 4.1 Make the version warning one check per feature and detect the new operations (D8). Verify: `engine-loader.service.spec.ts` for both scenarios of "Engine without the new operations".
- [ ] 4.2 Pass `alAviso` in map tests and list the warnings when the player closes (D9). Verify: `map-test-dialog` and `game-player.service` specs for the three scenarios of "Game warnings after a test".

## 5. Documentation and integration

- [ ] 5.1 Update `CLAUDE.md` ("Numbers, game values and calculations": the operations, the restricted condition of "If", game speed, the warnings after a test, the version check per feature). Verify: the named files and identifiers exist.
- [ ] 5.2 Run `npm run lint`, `npm test` and `npm run build` in `snake-manager`. Verify: all pass.
- [ ] 5.3 [user] With engine 1.6.0 running locally, build a map with fruits "Map level × 2, kept between 3 and 12", speed "If on mobile: 28, otherwise 21" and speed 60 on another map, and test both maps. Verify: the game plays as configured, and the second test lists the speed warning.

## Workflow follow-up

- Deploy the site after the engine release.
- Archive the change after deployment.
