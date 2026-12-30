# Design

## Context

See proposal.md for the motivation. It needs the model and the control of `color-formulas` (its design D1 to D3). What shapes the approach:

- `base-color` edits both map colours: a switch, a picker and the three channels, each of which already takes a calculation.
- `SectionContext.baseColor` gives the colour being edited to the previews and the board, which put it in `map_base_color`. They need a plain colour.
- A light is saved with its channels beside `intensity`; a tint has its colour in `color`.
- A default graphic's colour already accepts `"{{map_base_color}}"` when loaded, but does not offer it.

## Goals / Non-Goals

**Goals:**
- The same control and the same words everywhere.
- A section saved before keeps its JSON until its colours are edited.

**Non-Goals:**
- Formulas in the previews' sample values outside an adventure.
- Reading the colour of another element, such as the snake's.

## Decisions

### D1. What each colour can start from

| Colour | Fixed | Map's | Background's | Generated for the cell |
|---|---|---|---|---|
| Base colour | yes | no | no | no |
| Background | yes | yes | no | no |
| Styles of spheres and beveled blocks | yes | yes | yes | no |
| Snake, enemies, fruit | yes | yes | yes | no |
| Walls: all of them or a zone, colour and tints | yes | yes | yes | yes |

It is the order in which the game reads them, so no colour can depend on itself. The table lives in one place of the model, and a spec compares it with the engine's schema.

### D2. Base colour and background

`base-color` hosts `color-value`. The channels stay under the starting colour when it is fixed, with their calculations, as now: a calculated channel and steps can be used together. Their amounts offer the values known at that moment (`fieldMoment('base_color')`); those of the background also offer the map's difficulty index and colour variation, which the game reads before it from 1.10.0: the background has a moment of its own (`map1b`) between that of the base colour and that of the board. "Its own" for the background keeps starting at the colour it has in the saved map, fixed.

### D3. Colour being edited

`SectionContext.baseColor` stays a plain colour: the section editor evaluates the formula with the engine's `resolverColor` and the variables of the map, and publishes the result; until it answers, the last one. In the global section, where there is no level, the engine's sample is used and the sample says "On level 1". The background is published the same way, so what is made from it follows: the one being edited, the one inherited, or, without any, the one the engine gives to the colour being edited. Without formulas nothing is asked.

### D4. Lights and tints

A light with a plain colour is saved as now, with its channels beside `intensity`. With a formula it is saved as `{color: <formula>, intensity}`. A light loaded in the second form with a plain colour is kept in it. `isEditableLight` and `isEditableTint` accept what `ColorFormula` can edit.

### D5. The game's walls

It is offered as "Map's colour, varied per wall": the name says where it comes from. The variation does not apply twice when the formula uses the generated colour, so choosing it shows: "Each wall gets its own shade of the map's colour: its colour variation is already part of it." Clearing and inheriting do not change.

### D6. Lights that only lighten

A light's `blend` (engine 1.10.0) is a selector in its row: "Only lightens" (`screen`), saved without the key, and "Blends" (`normal`). It is one for each light because the engine reads it so, and a list can have both.

- Lights saved before have no `blend`, so they only lighten from now on and their maps change (decision of the user). Their JSON does not.
- A light with a `blend` the editor does not know is shown read-only.
- An adventure with a light that only lightens asks for engine 1.10.0: an older one blends it.

The tints of a bevel offer three things in one selector: "Lighten or darken" (an amount), "Mix with a colour" (saved without `blend`, as before) and "Lighten with a colour" (`blend: "screen"`). Between the last two the colour and the intensity stay. Only the last one asks for engine 1.10.0.

### D7. Outline of the walls

`border_color` (engine 1.10.0) is one more colour of `STYLE_GROUPS` and of the settings of a zone, "Outline colour", after "Colour" and with the same starting colours. While it is off it says "Black", and it starts black, so turning it on changes nothing until a colour is chosen. An adventure with it asks for engine 1.10.0.

### D8. One name for the map's colour

The selector of a colour offers "Map's colour", but the card where it is chosen was called "Walls". The card takes the same name and says what uses the colour, worked out from the section as it is being edited. Its sample is a patch of the colour with its variation, not a wall, because the walls may not use it. The background has a card of its own at all times, with the choice inside. Only names and layout change, nothing saved.

## Risks / Trade-offs

- [Existing specs expect a picker in each place] → without steps and with a fixed colour the control shows the same picker with the same id.
- [The evaluation is asynchronous, so a preview is one step behind] → the last run wins, as in `injectGraphicVariables`.
- [A narrow card with a list of steps] → steps are folded to one line with a summary, a setting takes the whole line while they are open, and checked on a phone.

## Migration Plan

Deployed with or after `color-formulas`; site only. Going back leaves saved formulas in place: the previous site shows them read-only or keeps them.
