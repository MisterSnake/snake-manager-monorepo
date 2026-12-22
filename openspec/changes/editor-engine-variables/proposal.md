# Proposal

## Why

Engine API 1.5.0 lets an adventure read the engine's values (level, board size, score and others) and calculate with them in its numeric fields. `editor-generation-settings` only keeps those values when they are already in the JSON. Authors still have no way to create them: an item in the last column or three more fruits at each level would have to be written by hand.

## What Changes

- Numeric fields accept a **number** or a **calculation** (sum, product, negative, nested), built without writing JSON and shown as a summary such as "Map level × 3". The engine's values (level, board size, score and others) are **game values**, chosen only as terms of a calculation; "variable" in the editor means only the author's own. A game value saved on its own in a loaded adventure is kept and shown, not offered.
- Maps to complete, lives, game speed, difficulty and every setting of "Automatic Map Generation", except the increase per level, take a number only; a calculation already saved in them is kept read-only with a "Clear" button.
- The game value list uses readable names with a short description, and offers in each field only the values the game knows when it reads that field. "On mobile" is yes/no, so it is only a condition.
- **Conditions** can use game values: those of the map and the game, and the score, lives, remaining fruits and snake length during play. The limits of a range take a calculation.
- **Actions** accept calculations as the number they set, add, subtract or multiply by.
- Each channel of the base colour takes a number or a calculation.
- Refinements made while using it: every slider marks the game's default, the section editor has a fixed block order and equal gaps, templates of a section are collapsible, and a map section template is saved with its section.
- The board draws an item whose calculated position depends only on values the editor knows (level and board size).
- Fields that `editor-generation-settings` shows read-only because they hold a variable or a calculation become editable.
- Out of scope: the graphics configuration (`appearance`), which the editor does not edit; walls, positions of the snake and enemies drawn on the board, the number of copies of a template, and operations beyond sum, product and negative, which need the engine first.

## Capabilities

### New Capabilities

- `engine-variables-editing`: how an author uses engine variables and calculations in numeric fields.

### Modified Capabilities

- `item-conditions`: game values in conditions, and calculated limits of a range.
- `game-variables`: calculations in actions.
- `generation-settings`: a default mark on every slider, and the settings that take only a number.
- `game-parameters`: the order and spacing of the section editor.
- `configuration-templates`: collapsible templates, and map section templates saved with their section.
- `adventure-configuration-roundtrip`: values with variables or calculations are kept while not edited, instead of being read-only.

## Impact

- `snake-manager`: the number editor of conditions (shared from now on), the section editor, the item editor (position, effects, repetition), limits, strategies, the action list, the board, and the models of those values.
- `snake-api`: no change.
- Order: after `editor-generation-settings` is archived. Needs engine 1.5.0 released before the site is deployed.
