# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- `GraphicSlot` is empty, a template use, or a kept value. An object that is not a template use is kept and read-only today.
- The game takes `{"default_graphic": {...settings}}` where it takes a graphic. An empty object is the usual look, and still wins over an inherited graphic.
- `crearPreviewPorDefecto` draws the default graphic of a place with settings and styles.
- `map-graphic-styles` gives the editors of lights and tints, and the styles in effect.

## Goals / Non-Goals

**Goals:**
- One control for a place, whether it uses a template or the game's graphic.

**Non-Goals:**
- Turning an adjusted default graphic into a graphic template.
- Settings for the default effects.
- The direction of the light by element: it belongs to the style of the spheres.

## Decisions

### 1. A third state of the slot

`GraphicSlot.settings`, a `DefaultGraphicSettings` or null, exclusive with `use` and `kept`. It is read from an object whose only key is `default_graphic`; one with other keys stays kept. Each setting is null when unset; unknown ones go to `extra`, and one the editor cannot read is kept read-only.

`DEFAULT_GRAPHIC_FIELDS` lists the settings by place:

| Place | Settings |
|---|---|
| Snake head | Colour, Eyes, Light colours, Softness |
| Snake body | Colour, Light colours, Softness |
| Normal enemy, erratic enemy | Colour, Eyes, Light colours, Softness, Turns per lap (1 to 100) |
| Item | Fruit, Leaves, Stem, Light colours, Softness |
| Wall zone | Colour, Bevel proportion, Size, Transparency, Tint of the sides |
| Walls | none, see decision 3 |

### 2. Choosing and adjusting

"Game's default" is the first option of the chooser, drawn by the engine. While a place is empty and nothing is inherited, an "Adjust" button chooses it and opens its settings in one step. "Clear" empties the place, as with a template. Closing the settings without changing any leaves the empty place empty.

Each setting has a switch and starts at the value the game uses: the table of colours of the default graphics is part of the engine's published schema (`default` of each setting), so the editor does not repeat it. For lights and softness it is the style in effect, when there is one.

*Alternative*: parameters like a template's (`graphic-parameters`). Rejected: they are only numbers and colours, always have a value, and could not say "not set, so inherited".

### 3. Walls

In the Walls place, choosing "Game's default" saves an empty `default_graphic`, and "Adjust" opens the style of the walls in the "Styles" group: the settings of all the default walls live in one place. In a zone the settings are its own, and those off show the style they inherit. Both use the same two editors of lists.

A zone with `default_graphic` counts as having a graphic, so it can be saved, also with no settings: it takes some cells back to the game's walls.

### 4. Items

`item-graphics` offers it in the item dialog and in a Fruit template's body. `item-preview` draws it in the row, with the settings its templates give when the item has none. The fields carry `data-param-field`, so a colour of the fruit can be a parameter of a Fruit template.

### 5. Uses elsewhere

- `boardGraphics` and `board-images` draw the settings of the snake, the enemies, the walls and the zones.
- `usesStyles` (feature `styles`, 1.9) also looks for `default_graphic`.
- The configuration check gives its problems by setting, not as one message without detail: the author wrote them, unlike the inside of a graphic.
- "Create variant" and "Generate" work as they do for an empty place.

## Risks / Trade-offs

- [Two ways to the game's graphic, empty and chosen] → the text of an empty place keeps saying what applies, and choosing it says that it no longer inherits.
- [An older editor shows the value as read-only] → it is kept and can be cleared.

## Migration Plan

Deploy with or after `map-graphic-styles`; only the site changes. Rollback keeps the values.
