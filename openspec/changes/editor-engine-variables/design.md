# Design

## Context

See proposal.md (Why) and the specs. What matters for the approach:

- `NumericExpression` (`models/condition.ts`) already models a number, an author's variable, a sum, a product and a negative as a tree, and `numeric-node` edits it. The JSON of a calculation in a numeric field is the same, without author's variables.
- `templatable-value` edits numbers, amounts and positions that may come from a template.
- After `editor-generation-settings`, models keep expressions raw (`isKeptValue`) and fields show them read-only.
- Item positions feed the board through `iPoint` and `jPoint`, which are numbers used in many places.

## Goals / Non-Goals

**Goals:** one expression model and one editor for fields, conditions and actions; plain numbers keep their current controls, models and JSON.

**Non-Goals:** evaluating expressions like the engine does; variables in graphics; new operators.

## Decisions

### D1. One expression model
`NumericExpression` moves to `models/numericExpression.ts` and gets the kind `engine` (an engine variable). `numeric-node` moves to its own folder and gets two inputs: the engine variables to offer, and whether author's variables are allowed (only in conditions). A separate editor for fields would duplicate the tree, its reordering and its summary.

### D2. A list of variables with the point where each is known
`models/engineVariables.ts` lists each variable: name, label, description, type, and the moment it becomes known. It also maps each field to the moment the game reads it. A field offers the variables of earlier moments:

| Moment | Fields | Variables known after it |
|---|---|---|
| start | | On mobile |
| game 1 | difficulty, lives | Chosen difficulty |
| game 2 | base index, increase per level | Base index, increase per level |
| game 3 | maps to complete | Maps of the game |
| map 1 | difficulty index, colour variation | Map level (from the start of the map), difficulty index, colour variation |
| map 2 | board size, game speed | Board width and height, speed |
| map 3 | starting amounts, percentages, snake size | Starting amounts, snake's starting length |
| map 4 | fruits required and simultaneous, enemy amounts | The same three, as decided |
| map 5 | items, limits, strategies, actions | |
| play | conditions | Score, lives, remaining fruits, snake length |

This is part of the engine's public contract (its configuration guide), like the schema. The schema says where a variable may be written, not whether its value is known there. A spec checks that the names match those of the schema copy, so that a new release cannot add or rename one unnoticed.

Offering every variable and relying on the engine's warnings was rejected: the author would only see the problem in the browser's console.

### D3. A value control around the current ones
New `numeric-value` component: a kind selector (number, variable, calculation) that projects the field's current control while the value is a number, and shows `numeric-node` otherwise. Sliders, number inputs and `templatable-value` keep working as they are. In `templatable-value`, variable and calculation are two more modes, and each bound of a range gets its own control.

### D4. Models hold a number or an expression
Fields that today are `number | null` keep that type and get a sibling expression, as they already do for template uses: the kept raw value becomes a `NumericExpression`. The rest of the code that reads the numbers does not change, and an unedited expression is saved from its loaded form.

### D5. Board
`evaluateKnown(expression, {level, width, height})` returns a rounded number, or null when it needs any other value. The board uses it for `resolvedI` and `resolvedJ`, the cells already used for template-based items, which are never saved. This small evaluation is the only one in the editor. It does not contradict the rule about template resolution, which stays in the engine. A result outside the board is listed and not drawn.

### D6. Conditions and actions
"On mobile" is a new condition kind, saved as the variable's text. A range's `min` and `max` become expressions; an unedited number is saved as a number. In an action, `ActionValue` holds an expression where it holds a number today; an engine variable in the previous operation names is not valid, so editing to a variable always writes the new names.

## Risks / Trade-offs

- [The list of moments drifts from the engine] → names are checked against the schema; the moments are checked by hand on each engine release, as `CLAUDE.md` will say.
- [An extra selector on every numeric field clutters the editor] → it is a small button beside the field, and the calculation opens below only when it is used.
- [Moving `NumericExpression` touches conditions] → done first, with their specs unchanged.
- [Fields allow less than the engine] → what the editor does not offer is still kept.
