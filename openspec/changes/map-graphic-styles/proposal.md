# Proposal

## Why

An author can colour a map only as a whole: the walls and the background share one colour, so a dark background or walls that stand out are not possible. Nor is there a way to change how the game shades its spheres and blocks. Engine 1.9.0 adds both; this change brings them to the editor.

## What Changes

- The background can follow the walls' colour, as today, or have its own colour and variation.
- Styles for the whole game or one map, in "Map graphics": spheres (light colours, softness, direction of the light), beveled blocks (proportion, tint of each side) and default walls (proportion, size, transparency, tint of each side).
- Previews and the board show graphics with the styles in effect.
- The API and the editor take the engine's new schema and graphics guide, so graphic templates and generated graphics can use the beveled block and the new light of the spheres.

Nothing is added to an adventure until the author turns something on.

## Capabilities

### New Capabilities
- `map-graphic-styles`: the background's own colour, and the styles of spheres, beveled blocks and default walls.

### Modified Capabilities
- `generation-settings`: the "Map graphics" card also holds and counts the background and the styles.
- `graphic-assignment`: the board draws the default walls with their style.
- `graphic-templates`: previews inside an adventure use its styles.
- `engine-integration`: what happens with an engine without styles.

## Impact

- **snake-manager**: `SectionParameters` and `SectionGraphics`, the "Map graphics" card, two list editors, the previews, the board's pictures, `AdventureContext`, `models/engineVariables.ts`, the engine's types and schema copies, `ENGINE_FEATURES`, CLAUDE.md.
- **snake-api**: copies of the schema and the graphics guide, the generation instructions, tests. No route changes.
- **Engine**: needs 1.9.0 (`engine-graphic-styles`, private repo).
- **Data**: no migration.
