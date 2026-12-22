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
| game 1 | difficulty, lives (numbers only) | Chosen difficulty |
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
New `numeric-value` component: one selector (Number, then the operations Negative, Product and Sum, with a separator between them; the terms of a calculation offer Number and Game value before the separator) that projects the field's current control while the value is a number, and shows `numeric-node` otherwise. A game value saved on its own is listed as "Saved game value" (not selectable) and kept. Sliders, number inputs and `templatable-value` keep working as they are. In `templatable-value`, calculation is one more mode, and each bound of a range gets its own control. A game value is never chosen on its own: it is a term of a calculation, which keeps the choice small and avoids two ways of writing the same thing.

The editor's own word "variable" is the author's (`map_condition_name` and the like); the engine's `{{name}}` values are "game values" everywhere the author reads them.

### D4. Models hold a number or an expression
Fields that today are `number | null` keep that type and get a sibling expression, as they already do for template uses: the kept raw value becomes a `NumericExpression`. The rest of the code that reads the numbers does not change, and an unedited expression is saved from its loaded form.

### D5. Board
`evaluateKnown(expression, {level, width, height})` returns a rounded number, or null when it needs any other value. The board uses it for `resolvedI` and `resolvedJ`, the cells already used for template-based items, which are never saved. This small evaluation is the only one in the editor. It does not contradict the rule about template resolution, which stays in the engine. A result outside the board is listed and not drawn.

### D6. Conditions and actions
"On mobile" is a new condition kind, saved as the variable's text. A range's `min` and `max` become expressions; an unedited number is saved as a number. In an action, `ActionValue` holds an expression where it holds a number today; an engine variable in the previous operation names is not valid, so editing to a variable always writes the new names.

### D7. Fields that take a number only
`NumberField.numberOnly` hides the selector of `numeric-value`. It is set on maps to complete, lives, game speed, difficulty and the settings of "Automatic Map Generation" (the increase per level opts out). A loaded value that is not a number is kept as a template use would be: read-only, with a "Clear" button. These fields change what the game does at its start or how the map is generated, so a calculation there would be hard to predict for the author; nothing in the engine forbids it, so this is an editor choice.

### D8. Base colour channels
`base-color` keeps its picker while all channels are numbers and shows each channel (0 to 255) as a `numeric-value`. A channel that is a calculation hides the picker, since no single colour represents it. The moment is `map1`. A channel with a template use keeps the read-only badge.

### D9. Defaults and order
Marks and starting values come from the game's configuration guide. Where the default depends on something else, the mark is computed: the lives from the difficulty in effect, the game speed from the device, the maps to complete from the adventure's maps. The block order and one gap for all blocks of the section editor are set in `section-parameters`, by one rule on the root element, so that a new block cannot be left out.

### D10. Map section templates
A map section template's body is edited by a nested section editor with its own form. It registers a `beforeSave` hook in `SectionContext`, so saving the section applies it, and tells the section when the author edited it (not when the form registers its controls), so the buttons show only for a real edit.

## Risks / Trade-offs

- [The list of moments drifts from the engine] → names are checked against the schema; the moments are checked by hand on each engine release, as `CLAUDE.md` will say.
- [An extra selector on every numeric field clutters the editor] → it is a small dropdown beside the field, and the calculation opens below only when it is used; the fields that take a number only do not show it.
- [Moving `NumericExpression` touches conditions] → done first, with their specs unchanged.
- [Fields allow less than the engine] → what the editor does not offer is still kept.
