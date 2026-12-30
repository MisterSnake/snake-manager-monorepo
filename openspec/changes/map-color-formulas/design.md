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

`base-color` hosts `color-value`. The channels stay under the starting colour when it is fixed, with their calculations, as now: a calculated channel and steps can be used together. Their amounts offer the values known at that moment (`fieldMoment('base_color')`); those of the background also offer the map's difficulty index and colour variation, which the game reads before it from 1.10.0. "Its own" for the background keeps starting at the colour it has in the saved map, fixed.

### D3. Colour being edited

`SectionContext.baseColor` stays a plain colour: the section editor evaluates the formula with the engine's `resolverColor` and the variables of the map, and publishes the result; until it answers, the last one. In the global section, where there is no level, the engine's sample is used and the sample says "On level 1". The background being edited is published the same way, so what is made from it follows.

### D4. Lights and tints

A light with a plain colour is saved as now, with its channels beside `intensity`. With a formula it is saved as `{color: <formula>, intensity}`. A light loaded in the second form with a plain colour is kept in it. `isEditableLight` and `isEditableTint` accept what `ColorFormula` can edit.

### D5. The game's walls

The variation does not apply twice when the formula uses the generated colour, so choosing it shows: "Each wall already varies: the colour variation is part of this colour." Clearing and inheriting do not change.

## Risks / Trade-offs

- [Existing specs expect a picker in each place] → without steps and with a fixed colour the control shows the same picker with the same id.
- [The evaluation is asynchronous, so a preview is one step behind] → the last run wins, as in `injectGraphicVariables`.
- [A narrow card with a list of steps] → steps are folded to one line with a summary, and checked on a phone.

## Migration Plan

Deployed with or after `color-formulas`; site only. Going back leaves saved formulas in place: the previous site shows them read-only or keeps them.
