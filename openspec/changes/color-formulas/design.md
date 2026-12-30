# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- A parameter's value is put in the graphic by the engine's resolver, and the engine already reads variables and operations wherever a graphic takes a colour. The limits are ours: `graphic-parameters` has only a picker, `graphicControls` recognises only plain colours, and `isColor` in the API refuses any other default.
- Calculations are edited with `NumericExpression` and `numeric-value`. `evaluateKnown` is the only evaluation in the editor.
- The engine's schema describes a formula, and both projects have a copy.
- An engine formula is nested (`{darken: {color: {rotate_hue: {color: ..., degrees}}, quantity}}`), which reads from the inside out.

## Goals / Non-Goals

**Goals:**
- One control for every colour of the editor; the second change only places it.
- What the control cannot edit is kept as loaded.
- No arithmetic of colours in the editor.

**Non-Goals:**
- Formulas written as text.
- Colour functions of time or chance (`gradient`, `options`...): they stay inside graphics, which are not edited by hand.
- A formula inside the second colour of a mixture.

## Decisions

### D1. Model: a start and steps

`models/colorFormula.ts` has `ColorFormula`: a start and an ordered list of steps. The innermost colour is the start and each enclosing operation a step, so loading unwraps the JSON and saving wraps it again. A colour without steps is saved plain, `{red, green, blue}` or `"{{map_base_color}}"`.

| Step in the editor | Saved as | Amount |
|---|---|---|
| Lighten | `light` | 0 to 100 % |
| Darken | `darken` | 0 to 100 % |
| Lighten with a colour | `screen_colors` (`color2`) | 0 to 100 % |
| Mix with another colour | `bring_closer` (`color2`) | 0 to 100 % |
| Turn the hue | `rotate_hue` | -360 to 360 degrees |
| Change the saturation | `saturate` | -100 to 100 % |
| Make more vivid | `accentuate` (`cut_percentage` kept if loaded) | 0 to 100 % |
| Add to red, green and blue | `offset_channels` | -255 to 255 |
| Multiply by a colour | `multiply_colors` (`color2`) | none |

The second colour of a step is a fixed colour or a variable. The same formula written with the chain in `color2`, a nested second colour, an unknown key or a function of time is not editable: the whole value is raw, shown with `templated-badge` and saved unchanged.

*Alternative*: a recursive tree like the calculations. Rejected: nearly every useful formula is a chain, and a list can be reordered and read from top to bottom.

### D2. Control

`components/color-value/` shows the picker and a menu for the start; "Add a step" adds one, and the control stays a plain picker until then. Steps can be moved and removed with `EntryList`, as the lights and tints are. Amounts use `numeric-value`, with the moment of the place, so they take calculations; the engine accepts one written the same way in graphics and in settings. An incomplete amount is not sent.

Inputs: the colours it can start from (`map`, `background`, `cell`), the moment and the variables to sample with. The transparency of a plain colour is kept as loaded; the engine's operations take none, so the first step removes it.

### D3. The result comes from the engine

The sample is drawn with `resolverColor` (`loadGraphicsTools`), so the editor has no copy of the arithmetic. With no engine or an older one, the steps can be edited and the sample is left out. The sample of a formula with the generated colour says that each wall varies.

### D4. Where the generated colour is offered

Only when the graphic's type is a wall. `graphicControls` gets the type of the graphic and `graphic-parameters` passes it on. A saved use elsewhere is kept and marked as a problem by the configuration check, which already checks the resolved adventure with the schema.

### D5. API

`isColor` becomes "fits the schema's definition of a fixed formula", with the variant for walls when the type is `graphic_wall`, compiled with the rest of the structures. The channels of a plain colour keep their limits, and `alpha` stays accepted in a plain colour. The types share their definitions in the schema, so the structure check cannot tell them apart: a walk over the body refuses the generated colour in the other types. For the same reason the editor's configuration check looks for it by place.

Values given where a graphic is used are part of the adventure, which the API does not check: nothing changes there.

### D6. Previews

`crearPreview` gives the generated colour as a fixed example. The board passes a variation of 0, as it does for the game's walls, so its walls show the map's colour. The public page and My Templates use the engine's samples, with the note that already says so; `readsVariables` learns the new name.

### D7. Older engine

`ENGINE_FEATURES` gets `colorFormulas` (1.10). `AdventureContext.refresh` asks for it when an adventure has an operation or the generated colour in the value of a colour, also through its templates.

## Risks / Trade-offs

- [An older site shows a formula as a black picker] → the API accepts formulas in defaults before the site is deployed, but only this site writes them.
- [The amounts of `accentuate` and `saturate` look alike to an author] → each step has a one-line explanation and the sample shows the result at once.
- [A published graphic with a formula is used in a site with an older engine] → there is one site and one engine, released in order.

## Migration Plan

Engine 1.10.0, then the API, then the site (`checklist.md`). Going back: the API and the site can be reverted while no graphic has a formula as a default.
