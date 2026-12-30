# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- `base_color` and `color_variation` belong to the section; `appearance` is modelled by `SectionGraphics`, which keeps unknown keys. An adventure saved by a newer editor survives an older one.
- The game reads the two background keys, and each setting of `appearance.graphic_styles`, from the most specific section that has it.
- A section's own `appearance` replaces its profile's as a whole.
- The engine applies the styles in its previews when they are given as an option.

## Goals / Non-Goals

**Goals:**
- Loading and saving a section adds no key.
- What the previews and the board show is what the game draws.

**Non-Goals:**
- Adjusting the default graphic of each element (change `adjustable-default-graphics`).
- A colour of the walls apart from the base colour.
- Drawing the background on the editor's board.

## Decisions

### 1. Stored form

```jsonc
"background_base_color": { "red": 10, "green": 10, "blue": 30 },
"background_color_variation": 12,
"appearance": { "graphic_styles": {
  "spheres": { "light_colors": [{ "red": 150, "green": 0, "blue": 200, "intensity": 10 }], "softness": 40, "degradation_direction": 225 },
  "beveled_blocks": { "beveled_proportion": 25, "bevel_composition": [{ "direction": "left", "lighten": 10 }] },
  "walls": { "beveled_proportion": 25, "size": 100, "transparency": 0, "bevel_composition": [] }
} }
```

`models/graphicStyles.ts` holds the settings of each style, typed `null` when unset, with their unknown keys in `extra`. A value the editor cannot read (a variable, a template use) is kept and shown read-only. `graphic_styles` and the two background keys join the owned keys.

### 2. Walls and background: one choice

Above the colours, "Walls and background" (in the group "Colours and styles", with the styles, since `adjustable-default-graphics`): "Same colours" or "Separate colours". The second shows the background's colour and variation, and labels the present ones as the walls'. A section is separate when it has either background key.

Choosing "Separate colours" starts at the colour and variation the background has now, from `map_background_base_color` and `map_background_color_variation` of the saved map, so nothing jumps. Without an engine that gives them it starts at the base colour and a variation of 12. Going back to "Same colours" removes both keys. The section says when the separate colours are inherited.

The two fields take the same values as the base colour and the colour variation, calculations included.

### 3. A "Styles" group in Map graphics

A fourth group beside Elements, Effects and Wall zones, with three parts, each with a sample drawn by the engine (a sphere, a block, a wall) with the styles being edited. Every setting has the usual switch: off means that it is inherited or left to the game, and the text says which.

| Setting | Control | Starts at |
|---|---|---|
| Light colours | list | one white light at 60 |
| Softness | slider 1 to 100 | 40 |
| Direction of the light | slider 0 to 360 with an arrow | 225 |
| Bevel proportion | slider 0 to 50 | 25 |
| Tint of the sides | list | left +10, top +20, right -20, bottom -30 |
| Size, transparency of the walls | sliders 0 to 100 | 100, 0 |

A wall setting turned on starts at the value in effect for beveled blocks, when there is one. Softness has a "Default" mark at 40, the one of the desktop, and its text says that mobile uses 20.

*Alternative*: a card of its own. Rejected: the colour, the styles and the graphics decide the look together.

### 4. Two list editors

- `light-colors`: rows with a colour, an intensity slider, move and remove. The text explains that each light falls over the previous ones, so the order matters.
- `bevel-composition`: rows with a side, "Lighten or darken" (-255 to 255) or "Mix with a colour" (colour and intensity), move and remove.

Both are inputs and outputs only, so the next change reuses them. The editor limits lights to 10 and tints to 20; a longer loaded list is kept. An empty list saved by the author means "the game's usual shading", offered as a button where a value is inherited.

### 5. Styles in effect

`AdventureContext.graphicStyles(mapIndex, device)` gives the saved ones, merged by setting from the resolved configuration. The section editor puts its unsaved ones over them, honouring the rule of the profile, and publishes the result in `SectionContext`, where previews and `board-images` read it. They are part of the key of a drawn picture. My Templates and the public pages use none.

### 6. Older engine

A feature `styles` (1.9) in `ENGINE_FEATURES`, asked for when an adventure uses a background key, `graphic_styles`, `beveled_block` or a new key of `sphere`. Editing and saving go on, and the samples say that they cannot be shown.

### 7. Copies in the API

The schema copy makes `beveled_block` and the new sphere keys valid in graphic templates. With the guide, the model can use them. The generation instructions say when: `beveled_block` for walls made of blocks, and `keep_graphic_defaults` only when the request asks for a look that must not follow the map. No paid call is made to check it, unless the user agrees.

## Risks / Trade-offs

- [The card grows long] → groups stay closed, with a one-line summary each.
- [Bevel percentages and tints are hard to imagine] → the sample changes while editing.
- [The API's copy of the schema is ahead of an engine not yet deployed] → the release order below.

## Migration Plan

1. Release engine 1.9.0. 2. Deploy the API. 3. Deploy the site. Rollback of the site keeps every new key as unknown.
