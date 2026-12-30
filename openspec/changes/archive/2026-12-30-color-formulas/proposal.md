# Proposal

## Why

The colour parameters of a graphic only take a fixed colour from a picker, so one custom wall cannot follow the colour of each map, nor vary from cell to cell as the game's walls do. Engine 1.10.0 adds operations on colours and `{{cell_generated_color}}`, the colour the game generates for each wall; the editor and the API need to let authors use them.

## What Changes

- A colour control with **formulas**: a starting colour (fixed, the map's, its background's or, in walls, the one generated for the cell) and an ordered list of steps, with a sample of the result.
- The colour parameters of a graphic use it, where a graphic is chosen and where its values are tried.
- The API accepts a colour variable or a formula as the default of a colour parameter, and refuses the generated colour in a graphic that is not a wall.
- The model that generates graphics gets the new guide, and is told to use the generated colour for walls that should vary.
- Copies of the engine's contract at 1.10.0, and one warning when the installed engine is older.

Formulas in the map's colours, the styles and the game's own graphics come in `map-color-formulas`.

## Capabilities

### New Capabilities
- `color-formulas`: the control that edits a colour as a starting colour and steps, what it offers in each place, and how it keeps what it cannot edit.

### Modified Capabilities
- `graphic-templates`: the default of a colour parameter can be a variable or a formula.
- `graphic-assignment`: the colour parameters of a chosen graphic take formulas.
- `graphic-generation`: generated walls can use the generated colour.
- `engine-integration`: what happens with an engine without colour formulas.

## Impact

- **snake-manager**: a model of colour formulas, a `color-value` control with its list of steps, `graphic-parameters`, `graphicControls`, the configuration check, `ENGINE_FEATURES`, the engine's types and schema copies, CLAUDE.md.
- **snake-api**: `templates/graphics.js`, copies of the schema and the guide, `generation/instructions.md`, tests. No route changes.
- **Engine**: needs 1.10.0 (`engine-color-formulas`, private repo).
- **Data**: no migration.
