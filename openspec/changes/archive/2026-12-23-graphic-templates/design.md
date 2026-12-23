# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- Template types are names of the engine schema's `$defs`, stored in `_editor.kind` (map and inner templates) or `template_type` (user and public ones).
- Only the API expands library and inner templates. The editor asks for it with a whole adventure, so a template outside an adventure cannot be resolved today.
- Responses of public templates never hold bodies, but a player's browser already gets them expanded inside an adventure.
- Engine 1.8.0 adds `crearPreview`, `revisarGrafica`, `variablesIniciales`, graphic `$defs`, and graphics written where they are used.

## Goals / Non-Goals

**Goals:**
- Reuse the template machinery (references, expansion, hash, publication, conversion) without a parallel one for graphics.
- One preview component for every place that shows a graphic.

**Non-Goals:**
- Assigning graphics to the game's elements (`graphic-assignment`).
- Creating graphics in the editor (`ai-graphic-generation`).
- Hiding the JSON from someone who inspects the browser's traffic: the engine draws in the browser, so it has to get there.

## Decisions

### 1. Types

`graphic_snake_head`, `graphic_snake_body`, `graphic_item`, `graphic_enemy`, `graphic_wall` and `graphic_effect`, the engine's `$defs`. Normal and erratic enemies share a type, and so do every effect (eating, crashing): they accept the same graphics. Inner templates of a graphic use the part types `graphic_frame`, `graphic_value`, `graphic_color` and `graphic_position`.

They go in a list of their own, `GRAPHIC_KINDS`, not in `TEMPLATE_KINDS`: the "add template" lists offer what can be written by hand, and graphics cannot.

### 2. Self-contained

A graphic template may use only its own inner templates, never map, user or public ones. The editor can then resolve one without the API: it builds a small configuration with the inner templates as local definitions, and calls `resolverConfiguracion`. Conversion and publication bring nothing along.

*Alternative*: allow library parts inside graphics. Rejected: the author cannot see or edit a graphic, so nobody could manage those references.

### 3. Parameter information

A list `parameters: [{name, label, type, min?, max?, step?}]`, with `type` `number` or `color`:

- map and inner templates: `_editor.parameters`, with the text in `_editor.description` (the engine ignores `_editor`);
- user and public templates: a field `parameter_info`, beside the existing `description`.

Default values stay in the body (`default_value`), the only place the engine reads. The API refuses information about a parameter the body does not declare, a default of another type or outside its range. A declared parameter without information is shown as a plain number or colour, by its default. Conversion and publication copy the list. It is not part of the hash, because it cannot change without the body.

### 4. Bodies cannot change

`PATCH /user-templates/:id` refuses `template`, `inner_templates` and `parameter_info` for graphic types with 422. The editor shows no editor for them. A changed graphic is always a new template, so an adventure that uses one never changes its look by surprise.

### 5. Check in the API

`templates/graphics.js` checks a graphic body and its inner templates when a user template is created and when one is published:

- at most 64 KB of JSON;
- only its own inner templates are used;
- the structure fits the schema, in a partial mode where a template use or a parameter is accepted in any place, and `required` is ignored.

It uses Ajv over `snake-api/templates/snake-engine.schema.json`, a copy taken from each engine release like the editor's; a test compares both copies. The API cannot compile a graphic, so limits and compile problems are only found by the engine: when a graphic is accepted in the editor, and again when a game loads it.

Graphics inside an adventure's configuration are not refused on save: the adventure's owner is the one affected, and the game falls back to the default graphic.

### 6. Preview component

`graphic-preview` takes the type, the body with its inner templates, parameter values and variables. It resolves (decision 2), calls `crearPreview`, and passes on the problems without showing them. For snake heads, bodies and enemies it shows selectors for direction and, for the snake, state and action, listing only the values the graphic has frames for. Behind the graphic there is a soft grid of cells (3 by 3, or 11 by 11 for an effect; none in a list's rows), drawn with CSS because the engine's canvas is transparent. It destroys its preview with the component, and never puts engine objects in signals.

`graphic-parameters` shows a slider or number input, or a colour picker, per parameter, starting from the defaults. Trying values changes nothing that is saved.

Variables: inside an adventure, `AdventureContext` offers `variablesIniciales` of the expanded configuration for the map and device being edited (map 1 for the global section), calculated again after each load and save. In My Templates, Public Templates and publishing, none are passed and the engine uses its samples, which the preview says when the graphic reads a variable.

### 7. Previews of public templates

`GET /public-templates/:id/graphic` returns `{template, inner_templates, parameter_info}` for graphic types only, to its creator in any state and to others while it is available or in use in one of their adventures. The other responses still hold no body. *Alternative*: an image made on publication. Rejected: parameters could not be tried.

### 8. Read-only in the library

`template-definition-editor` shows, for a graphic type, the name, description, preview and parameters, instead of body, parameter picker and inner list. An inner graphic template (one a Fruit template carries) is shown the same way. Rename, remove, convert and promote work as for the others: `CONVERTIBLE_KINDS` gains the six types.

## Risks / Trade-offs

- [Partial validation lets through a graphic that fails once resolved] → the engine checks the resolved one before it is accepted, and a game never stops because of a graphic.
- [Two copies of the schema drift] → a test compares them.
- [Many previews on one page] → the engine shares one loop, and lists create a preview only while its row is visible.
- [No way to create graphics until the next changes] → the sample script; the three changes can also be released together.

## Migration Plan

Release engine 1.8.0, deploy the API, then the site. An older editor lists a graphic template by its raw type and cannot open its body editor, so no graphic template may be created before the site is deployed. Rollback: redeploy the previous API and site; graphic templates stay stored.
