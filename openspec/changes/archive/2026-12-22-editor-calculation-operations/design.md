# Design

## Context

See proposal.md for the motivation. Current state:

- `NumericExpression` (`models/numericExpression.ts`) is one tree for fields and conditions, with kinds `number`, `variable`, `engine`, `add`, `multiply`, `minus` and `raw`. A node it cannot read is kept `raw` and saved unchanged. `NUMERIC_KINDS` feeds the selectors of `numeric-value` (root) and `numeric-node` (terms). "Negative" at the root only where `allowNegative` is set.
- `evaluateKnown` is the only evaluation in the editor: numbers, level and board size, then `Math.round`.
- `NUMBER_FIELDS.numberOnly` hides the calculation selector (D7 of `editor-engine-variables`); game speed is one of those fields.
- `EngineLoaderService.warnIfVariablesUnsupported` warns once per session when the engine is older than 1.5.0.
- The engine contract of 1.6.0 (from its public `.d.ts` and schema): the operations `lowest`, `highest` (lists of 2 or more), `clamp {value, min, max}`, `map_range {value, from: [a, b], to: [c, d]}`, `round`, `floor`, `ceil`, `abs` (one value), `mod {value, divisor}`, `pow {base, exponent}` and `if {when, then, else}`, with `when` limited to booleans, `"{{game_is_mobile}}"`, `is_not_true`, `and`, `or`, `compare_equal` and `verify_range` over field values. Rounding is halves toward +∞ (`Math.round`). `opciones.alAviso` receives `{ campo, mapa, motivo, valorOriginal, valorUsado }`.

## Goals / Non-Goals

**Goals:**
- Every operation of 1.6.0 editable wherever a calculation is today, loaded and saved without loss.
- "If" built with the existing condition editor, restricted to what the engine accepts there.
- The engine's warnings visible to the author after a map test.

**Non-Goals:**
- Predicting before saving whether a calculation goes out of a field's range (it would need the engine's evaluation for every map and device; a later change if the engine offers a pure function for it).
- Opening other number-only fields than game speed.
- Showing warnings after a full Play from the adventure list or the home page.

## Decisions

### D1. Kinds with named slots

`NumericKind` gains `lowest`, `highest`, `clamp`, `map_range`, `round`, `floor`, `ceil`, `abs`, `mod`, `pow` and `if`. Each kind has a fixed list of slots in `terms`: lists for `add`, `multiply`, `lowest` and `highest`; one term for `minus`, `round`, `floor`, `ceil` and `abs`; `[value, min, max]` for `clamp`; `[value, from a, from b, to c, to d]` for `map_range`; `[value, divisor]` for `mod`; `[base, exponent]` for `pow`; `[then, else]` for `if`, plus `when: Condition`. A table `OPERATION_SLOTS` gives each kind its slots and their labels ("Value", "Minimum", "From"...), so `setKind`, `invalid`, `getSnakeParams` and the node editor read one table. `setKind` keeps terms by position: the first term always becomes the new value, and missing slots start at the kind's neutral number.

- *Alternative: one class per operation.* The editor already edits one mutable node in place and changes its kind; separate classes would make `setKind` replace the object, which the components do not expect.

### D2. Loading

`load` treats an object as an operation when it has exactly one operation key of the engine's list and the shape is right (list length, keys present). Anything else stays `raw`, as today, including an `if` whose condition is outside the subset of D4: it is kept unchanged and shown read-only.

### D3. Selector

`NUMERIC_KINDS` gets a `group`. The selector shows Number (and Game value in terms), then, separated by group: arithmetic (Negative, Product, Sum, Absolute value, Remainder, Power), limits (Smallest of, Largest of, Kept between, Rescaled), rounding (Rounded, Rounded down, Rounded up) and If. `allowNegative` still applies only to "Negative" at the root.

### D4. The condition of "If"

`Condition` gets a `restricted` mode, given to the condition editor through an input. In that mode the node selector offers always, never, "On mobile", "is not true", all of, any of, all numbers equal and a number within a range, and the numbers offer no author's variables and no play values (they use the field's moment from `FIELD_MOMENTS`, like any calculation of that field). A loaded condition is checked against the same rule (D2). `Condition` and `NumericExpression` import each other; both use the other only inside methods, so the cycle is safe at load time.

### D5. Summaries

`describe()` writes each operation in words: "smallest of (a, b)", "largest of (a, b)", "v, between a and b", "v rescaled from a–b to c–d", "rounded (v)", "rounded down (v)", "rounded up (v)", "|v|", "v mod d", "a ^ b", "If on mobile: a, otherwise b". The condition uses the summary the condition editor already writes.

### D6. Evaluation on the board

`evaluateKnown` evaluates every operation except `if` (it would need the device, and the board is drawn per section) with the formulas of the engine contract, and keeps `Math.round` at the end. A spec takes each acceptance scenario of the engine's change that only needs level and board size and checks the same result.

### D7. Game speed

`numberOnly` is removed from the game speed field. Its moment is the board's (the engine reads it with the dimensions), so "Board width" and "Board height" are not offered there; `FIELD_MOMENTS` already says so and a spec checks it.

### D8. Version warning

`warnIfVariablesUnsupported` becomes one check per feature: `{ variables: 5, operations: 6 }` minor versions, each warning once per session. `AdventureContext` asks for `operations` when the saved configuration has any key of the new operations in a numeric position (`usesNewOperations`, a walk over the JSON like the variable registry's).

### D9. Warnings after a map test

`GamePlayerService.play` passes `alAviso` for map tests when the engine is 1.6.0 or later, and collects the warnings in a signal. When the player closes, `map-test-dialog` (still the owner of the test) shows them in a small modal: the field translated through a map from engine paths to the editor's labels (`NUMBER_FIELDS` labels, then the raw key), the map number, the written value summarised with `describe()`, and the value used or "not used".

## Risks / Trade-offs

- [The selector gets long] → Groups with separators, and the common kinds stay first.
- [A loaded `if` with a condition the editor cannot model] → Kept raw and read-only (D2), never rewritten.
- [The editor's evaluation drifts from the engine's] → D6 compares it with the engine's scenarios, and on each engine release the `.d.ts` and schema copies are updated (as `CLAUDE.md` already says).
- [Opening game speed lets the author write a speed outside 0–43] → The engine brings it to the limit, and the map test lists the warning.
- [The import cycle between `Condition` and `NumericExpression`] → Lint and the specs run on it; if a rule rejects it, the loader of `when` is injected from `condition.ts`.

## Migration Plan

Deploy after the engine's 1.6.0 release. With an older engine, D8 warns and nothing else changes. Rollback: the previous site; adventures saved with the new operations keep them (the previous editor shows them as raw values and saves them unchanged).
