# Proposal

## Why

`color-formulas` lets the parameters of a graphic be made from the map's colour. The colours of the map, its background, the styles and the game's own graphics still take fixed colours only, so an author cannot make a background from the map's colour, a snake that contrasts with every map, or a hue that changes with the level.

## What Changes

- The base colour and the colour of the background take formulas. The base colour can use the level and the game's values; the background can also use the map's colour.
- The colours of the styles (lights, tints, all the walls) and of the settings of the game's graphics take formulas.
- The game's walls, all of them or in a zone, get an "Outline colour"; it is black without it, as now.
- Each light says how it is mixed: "Only lightens", also for those already saved, or "Blends", what they did before. Blending darkens pale balls, such as the eyes.
- The colour and the tints of the game's walls, all of them or in a zone, can also use the colour generated for each cell.
- Previews, samples and the board follow the formulas being edited.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `color-formulas`: what each colour of a section can start from.
- `generation-settings`: the base colour can be a formula.
- `map-graphic-styles`: the background, the lights and the tints can be formulas; how a light is mixed.
- `graphic-assignment`: the settings of the game's graphics can be formulas.

## Impact

- **snake-manager**: `base-color`, `light-colors`, `bevel-composition`, `style-settings`, `default-graphic-settings`, their models, `SectionContext.baseColor`, `injectGraphicVariables`, the samples of "Colours and styles", CLAUDE.md.
- **snake-api**: none.
- **Engine**: needs 1.10.0. **Changes before**: `color-formulas`.
- **Data**: no migration.
