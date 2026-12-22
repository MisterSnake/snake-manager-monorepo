# Proposal

## Why

Engine 1.6.0 adds calculation operations (bounds, rescaling, rounding, remainder, power and a conditional value) and one rule for values outside a field's range: they are brought to the nearest limit, with a warning the embedder can read through `alAviso`. The editor only offers what the engine accepts, so today an author cannot write "fruits = level × 2, between 3 and 12" or "speed 28 on mobile and 21 on desktop" in one field, and never learns that the game adjusted a value.

## What Changes

- The calculation editor offers the new operations: smallest of, largest of, kept between, rescaled, rounded (to nearest, down, up), absolute value, remainder, power and "If". Each is saved in the engine's form (`lowest`, `highest`, `clamp`, `map_range`, `round`, `floor`, `ceil`, `abs`, `mod`, `pow`, `if`) and shown as a one-line summary. They are offered in numeric fields and in the numbers conditions compare.
- "If" takes a condition built with the condition editor, limited to what the game can decide when it reads the field: always, never, "On mobile", not/all of/any of, and comparisons of numbers, game values known at that moment and calculations. Author's variables, play values and "in order" are not offered there.
- Game speed takes calculations, so it can be rescaled by level or chosen by device. The other fields that take a number only keep that rule.
- The board draws an item whose position uses the new operations when the editor can evaluate it, with the same rounding as the engine.
- A map test collects the game's warnings about numeric values and, when the player closes, lists them (field, map, value written, value used).
- With an engine older than 1.6.0 the editor keeps editing and saving the new operations, and says once per session that the installed game ignores them.
- The engine's schema and `snake-engine.d.ts` copies move to 1.6.0.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `engine-variables-editing`: the calculations offered, game speed taking calculations, summaries of the new operations, positions drawn on the board, the conditional value, and the warning for an older engine.
- `item-conditions`: the numbers a condition compares accept the new operations.
- `map-test`: the game's warnings about numeric values are listed after a test.

## Impact

- `snake-manager/src/app/models/numericExpression.ts`, `models/evaluateKnown.ts`, `models/condition.ts` (the restricted condition of "If"), `components/numeric-node/`, `components/numeric-value/`, `components/condition-editor/`, `components/section-parameters/` (`NUMBER_FIELDS` for game speed), `components/templated-badge/describe-value.ts`.
- `engine/engine-loader.service.ts` (version warning), `services/game-player.service.ts` and `components/map-test-dialog/` (warnings), `engine/snake-engine.d.ts`, `engine/snake-engine.schema.json`.
- `CLAUDE.md` ("Numbers, game values and calculations").
- Depends on the engine's 1.6.0 release; the site is deployed after it.
