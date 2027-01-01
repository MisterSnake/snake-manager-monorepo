# Design

## Context

See `proposal.md` for the motivation. The editor already chooses and adjusts the game's own graphic in the places of elements:

- `models/defaultGraphic.ts` has the settings of each place (`DEFAULT_GRAPHIC_FIELDS`), compared with the engine's schema by a spec, and `defaultGraphicPlace`, which gives null for an effect.
- `GraphicSlot.from(value, effect)` keeps a `default_graphic` in an effect as an unreadable value.
- `graphic-slot` shows "Game's default" and Adjust wherever `ownPlace()` is not null. The four effect places and an item's `on_eat` already pass their place; a zone's crash passes none.
- `setting-row` draws a number (slider, whole steps), a colour, or one of two lists (lights and tints).
- `default-graphic` already draws effects and passes settings to the engine, with a fixed number of cells.

The engine's schema gives the usual value of every setting of an effect, except the light colours. Some differ by place: the reach (1.5, 1.8 and 5 cells) and the fade (50 and 100 %).

## Goals / Non-Goals

**Goals:**
- One way of choosing and adjusting the game's graphic, for elements and effects: the same component, buttons, Ok and Cancel.
- Limits and usual values that come from the engine's schema, or are compared with it by a spec.

**Non-Goals:**
- A screen of its own for effects.
- Game values or calculations as settings of an effect: they are kept, as in the other default graphics.

## Decisions

### D1. The effects become places with settings
`DefaultGraphicPlace` gains `item.on_eat`, `walls.on_player_crash`, `normal_enemy.on_player_crash` and `erratic_enemy.on_player_crash`, with their fields and their `$defs` (`graphic_default_eat`, `_wall_crash`, `_normal_enemy_crash`, `_erratic_enemy_crash`). `defaultGraphicPlace` then accepts them, and "Game's default" and Adjust appear without conditions of their own. The `effect` argument of `GraphicSlot.from` and `LOOK_ROLES` go away.

The crash of a wall zone passes `walls.on_player_crash`. Its empty text is "Not changed", so nothing is drawn as if it applied, as in the zone's walls.

*Alternative:* a separate component for effects. Rejected: it would repeat the slot, its undo and its parameter marks.

### D2. Starting values by place, from the schema
A number of an effect has no `start` that serves every place. The row takes its usual value from `gameDefaults(schema, place)`, and `start` stays as what is used without an engine. It gives the text while the setting is off ("1.5 cells, as the game does"), the starting value and the "Default" mark of the slider. Elements keep their texts.

The style of the spheres still comes first for the light colours and the softness. The spec that compares fields with the schema also compares these values and accepts whole-number settings.

### D3. New kinds of setting
- `NumberSetting` gets an optional `step` (0.1 for the reach) and the units "cells" and "turns". The value is rounded to the step, so that 1.6 is not saved as 1.6000000000000001.
- `ChoiceSetting` (`options`), a `select`: Slows down, Steady, Speeds up. A value that is not among them is kept.
- The colours of the stars, a list. `effect-colors` extends `EntryList`, which gets a minimum of entries, with `color-value` in each row. A colour it cannot read is shown as kept, in its row.

The size of an effect (1 to 200 %) is a setting apart from `WALL_SIZE` (0 to 100 %), although both are saved as `size`.

*Alternative for the colours:* `light-colors` without its other fields. Rejected: a light has an intensity and a way of mixing, and may be left empty; these may not.

### D4. Order and groups of the settings
An effect has 11 settings, more than any element. They go in three groups with a heading, in this order: **Look** (colours, outline, points or lights and softness, size, transparency), **Spread** (reach, rays, rotation, movement) and **Time** (duration, fade). A field says its group; a place without groups looks as today.

### D5. Size of the preview
With settings, `default-graphic` leaves out `celdas`: the engine then shows as many cells as those settings need. The canvas grows with them, so it goes in a box of a fixed side (66 px in a row, 240 px in Adjust) and is reduced with CSS to fit. Without settings the call stays the same.

*Alternative:* calculate the cells in the editor. Rejected: it would repeat a rule of the engine.

Moving a slider draws the preview again on each step. The engine prepares its pictures each time, so the redraw waits for the next frame and only the last value is drawn.

### D6. Names of the fields in a template
`fieldLabel` gets the names of the new keys. It calls the colour in an item's `default_graphic` "Fruit"; in its effect it must say "Color".

### D7. Older engines
A feature `effectSettings` (minor 14) and `usesEffectSettings(value)`: a `default_graphic` in `on_eat` or `on_player_crash`. `usesStyles` also finds that key and asks for 1.9.0; it leaves the effects out, so that one adventure does not give two warnings about the same thing.

### D8. Contract copies
The copies are at 1.11.0. All of them go to 1.14.0 together: an API test compares both schemas. 1.12.0 and 1.13.0 changed no key of the configuration.

## Risks / Trade-offs

- [The largest effects are expensive to prepare while a slider moves] → One redraw per frame (D5); the walk-through checks it on a phone.
- [`{default_graphic: {}}` in an effect replaces an inherited one and looks as if nothing was chosen] → The row says "Game's default" and "Instead of the one from …", as the elements do.
- [Adventures that already have a `default_graphic` written by hand in an effect stop being read-only] → They are saved the same; the round-trip specs cover it.

## Migration Plan

Deploy the engine 1.14.0, then the API (its copy of the schema checks the templates that are created), then the site. Going back to an older site is safe: it keeps the settings of an effect as a value it cannot read.
