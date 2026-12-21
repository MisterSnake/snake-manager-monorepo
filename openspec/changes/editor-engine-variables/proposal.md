# Proposal

## Why

Engine API 1.5.0 lets an adventure read the engine's values (level, board size, score and others) and calculate with them in its numeric fields. `editor-generation-settings` only keeps those values when they are already in the JSON. Authors still have no way to create them: an item in the last column or three more fruits at each level would have to be written by hand.

## What Changes

- Numeric fields accept a **number**, an **engine variable** or a **calculation** (sum, product, negative, nested), built without writing JSON and shown as a summary such as "Map level × 3".
- The variable list uses readable names with a short description, and offers in each field only the variables the game knows when it reads that field.
- **Conditions** can use engine variables: those of the map and the game, and the score, lives, remaining fruits and snake length during play. "On mobile" can be used as a yes/no condition.
- **Actions** accept variables and calculations as the number they set, add, subtract or multiply by.
- The board draws an item whose calculated position depends only on values the editor knows (level and board size).
- Fields that `editor-generation-settings` shows read-only because they hold a variable or a calculation become editable.
- Out of scope: graphics (including the map's base colour variable), which the editor does not edit; walls, positions of the snake and enemies drawn on the board, and the number of copies of a template.

## Capabilities

### New Capabilities

- `engine-variables-editing`: how an author uses engine variables and calculations in numeric fields.

### Modified Capabilities

- `item-conditions`: engine variables in conditions, and calculated limits of a range.
- `game-variables`: engine variables and calculations in actions.
- `adventure-configuration-roundtrip`: values with variables or calculations are kept while not edited, instead of being read-only.

## Impact

- `snake-manager`: the number editor of conditions (shared from now on), the section editor, the item editor (position, effects, repetition), limits, strategies, the action list, the board, and the models of those values.
- `snake-api`: no change.
- Order: after `editor-generation-settings` is archived. Needs engine 1.5.0 released before the site is deployed.
