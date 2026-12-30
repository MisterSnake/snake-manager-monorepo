# Proposal

## Why

Where no graphic template is chosen, the editor shows the game's own graphic but offers nothing to change in it. An author who only wants a blue snake or a yellow fruit has to find or generate a whole graphic. Engine 1.9.0 lets the game's graphics take settings; this change offers them.

## What Changes

- "Game's default" can be chosen in every place of an element, as one more option, also to go back to it where a graphic is inherited.
- Once chosen it can be adjusted: colours, light colours and softness of the snake's head and body, both enemies and the fruit; the eyes and pupils of the head and the enemies; the leaves and the stem of the fruit; how fast an enemy's spheres turn.
- An item, a Fruit template and a wall zone can use it too. In a zone, the default walls take their own colour, bevel, size, transparency and tints, starting from the settings of the walls.
- The settings of all the walls (colour, bevel, size, transparency and tints) are in the "Walls" group (before, "Wall zones"), above the zones, and no longer with the styles; "Elements" no longer has the walls.
- The effects keep the game's graphic without settings.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `graphic-assignment`: the game's own graphic can be chosen and adjusted in sections, items and wall zones.
- `map-graphic-styles`: all the walls have a colour of their own.

## Impact

- **snake-manager**: `GraphicSlot`, `graphic-slot`, `graphic-value`, `default-graphic`, `item-graphics`, `item-preview`, `wall-zones`, the board's pictures, parameter marks, CLAUDE.md.
- **snake-api**: adventures keep the empty objects of their configuration (`{"default_graphic": {}}` was dropped when saved); tests that a Fruit template with these settings is saved, published and expanded.
- **Engine**: needs 1.9.0. Needs `map-graphic-styles` (list editors, styles in the previews).
- **Data**: no migration.
