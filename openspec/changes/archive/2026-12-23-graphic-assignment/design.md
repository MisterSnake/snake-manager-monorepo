# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- `appearance` and an item's `graphic` are kept in the models' `extra`. The section editor has a "Map graphics" card with the base colour and the colour variation.
- The game reads `graphic_defaults` role by role from the most specific section, but `walls.regions` as a whole. An item's `graphic` comes before the default of `item`.
- Engine 1.8.0 takes a graphic definition in each of those places. A template use there resolves to a definition.
- Items' graphics are read only on maps with a `walls` grid, the only ones with a fruit list.

## Goals / Non-Goals

**Goals:**
- One control for every place a graphic goes.
- Adventures with hand-written graphics survive untouched.

**Non-Goals:**
- Drawing the real graphics on the editor's board.
- Editing `graphic_elements`.
- Graphics for each enemy: the engine has one per enemy type.

## Decisions

### 1. Stored form

Always the role form, with a template use in each role:

```jsonc
"appearance": { "graphic_defaults": {
  "snake": { "head": { "template": "Dragon" }, "body": { "user_template": "<id>" } },
  "item": { "entity": { "template": { "template_name": "Coin", "size": 80 } }, "on_eat": { "public_template": "<id>" } },
  "walls": { "entity": { }, "on_player_crash": { }, "regions": [ { "x": { "from": 0, "to": 3 }, "y": 0, "entity": { } } ] }
} }
```

An item is saved as `"graphic": {"entity": use, "on_eat": use}`. The editor writes no `graphic_elements` and no names. The short forms (`item: use`, the `fruit` alias) are read, and saved as loaded until the author changes that entity.

### 2. Model

`models/sectionGraphics.ts`: `SectionGraphics` holds one `GraphicSlot` per role and the list of `WallZone`. A slot is empty, a template use, or a kept value (a name, a definition, a use the editor cannot read). `appearance` and `graphic` join the owned keys of `SectionParameters` and `FruitData`; unknown keys inside them stay in their `extra`, `graphic_elements` included.

### 3. One control: `graphic-slot`

It shows the preview of the chosen template with its name, and buttons to choose, adjust the parameters and clear. Choosing opens `template-use-editor` limited to the role's type, with a preview per option and the public search. When empty, it says what applies instead: the graphic inherited (with its preview and where it comes from) or "Game default". A kept value is shown with `templated-badge` and can only be cleared.

The preview uses the variables of the map and device being edited. Wall previews use column and row 0, in zones too.

### 4. Roles and types

| Place | Type | Scope |
|---|---|---|
| Snake head, snake body | `graphic_snake_head`, `graphic_snake_body` | global, map |
| Item, normal enemy, erratic enemy, walls | `graphic_item`, `graphic_enemy`, `graphic_enemy`, `graphic_wall` | global, map |
| When an item is eaten; crash into a wall, a normal enemy, an erratic enemy | `graphic_effect` | global, map |
| Item's own graphic; its effect when eaten | `graphic_item`, `graphic_effect` | item, Fruit template |
| Zone's walls; its crash effect | `graphic_wall`, `graphic_effect` | global, map |

The map section template body (a map profile) shows the same card. Inside a Fruit template or a map section template the pickers also offer the container's inner graphics.

### 5. Wall zones

A list in the card, in order, later zones over earlier ones. Each has a column range, a row range (either can be "all"), a graphic and a crash effect; at least one of the two is needed to save it.

On a map section with a drawn board, "Mark on the board" lets the author drag a rectangle, through a tool class like the existing ones; the zones are outlined on the board while the card is open. Resizing the board changes no zone, but one left entirely outside it is marked with a warning.

Because regions are not merged, a section with none shows those it inherits, read-only, with "Customize here", which copies them into the section. A section with zones of its own over inherited ones says that these replace them. A section emptied by the author saves no `regions`, so it inherits again.

### 6. Many animated walls

An animated wall is drawn on every frame, once per cell. When a map's walls graphic, or a zone's, is animated and the drawn board has more than 100 such walls, the editor shows a notice. It never blocks.

### 7. Older engine

The feature `graphics` (1.8) of the loader covers assignment too: with an older engine the choices are kept and saved, previews show a message, and an adventure that uses graphics gives the once-per-session warning.

## Risks / Trade-offs

- [The Map graphics card grows long] → three collapsible groups (Elements, Effects, Wall zones), each with a one-line summary.
- [A configuration set by name and one by template in the same role on different sections] → the inherited value says which section wins, taken from the resolved configuration.
- [Expansion inside `appearance` untested today] → API tests for the four kinds of reference in every role.

## Migration Plan

Deploy after `graphic-templates` and engine 1.8.0. Rollback: the previous site keeps `appearance` and `graphic` as unknown keys, so nothing is lost.
