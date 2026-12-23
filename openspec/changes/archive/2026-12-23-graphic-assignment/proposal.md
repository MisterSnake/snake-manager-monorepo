# Proposal

## Why

With `graphic-templates` an author can own graphics but not put them in an adventure: the editor keeps `appearance` and an item's `graphic` as raw keys and offers no field for them. This change lets the author choose a graphic template in every place where the game takes one.

## What Changes

- Default graphics, for the whole game and for each map, by device: snake head, snake body, item, normal enemy, erratic enemy and wall.
- Default effects: when an item is eaten, and when the player crashes into a wall, a normal enemy or an erratic enemy.
- Each item, and each Fruit template, can have its own graphic and its own effect when eaten.
- Wall zones: parts of the board whose walls have their own graphic and crash effect. On a drawn board they are marked with the mouse; elsewhere they are written as ranges of columns and rows.
- Every choice is a use of a graphic template of the matching type (map, inner, user or public), with its parameters and its preview. There is no other way to set a graphic.
- Graphics that an adventure already sets by name are kept, shown as such, and can be cleared.

## Capabilities

### New Capabilities
- `graphic-assignment`: where a graphic template can be chosen, wall zones, inheritance, and graphics set by name.

### Modified Capabilities
- `generation-settings`: the "Map graphics" card also holds the graphics, and counts them.

## Impact

- **snake-manager**: a new model for `appearance`, `SectionParameters`, `FruitData`, `section-parameters` (Map graphics card), `fruit-list-detail`, the board (zone selection), `template-use-editor` (graphic options with previews), `public-template-search`, the parameter marks (`fieldLabel`), CLAUDE.md.
- **snake-api**: no change to expansion, which already rewrites references anywhere in a configuration; tests for references inside `appearance` and `graphic`.
- **Engine**: needs 1.8.0 (a graphic written where it is used).
- **Data**: no migration.
