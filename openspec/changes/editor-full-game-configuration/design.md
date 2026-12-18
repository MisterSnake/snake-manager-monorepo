# Design

## Context

See proposal.md for the motivation. The facts that shape the approach:

- The editor turns `configuration` into a tree of mutable model classes (`loadConfiguration` / `getSnakeParams`). Each model keeps the keys it does not own in `extra` (`unknownKeys` against its `OWNED_KEYS`) and merges them back on save. Models read values through guards (`num`, `bool`, `str`, `asRecord`), so a template reference in a modelled key reads as "no value" and is lost.
- Global sections (`general_configurations.general|desktop|mobile`) use `AdventureGlobalParameters` and map sections use `MapParameters`. They are different classes, although the engine reads every non-global key from both, through the same precedence (map device → map general → global device → global general).
- The engine's public contract is the ES module loaded by `EngineLoaderService`, typed by a `.d.ts` copied from each game release. The editor never reads the engine's sources: this repo is public.
- The configuration's grammar for the game part has about 55 node types and the graphics about 65 more. A template may replace any node. Only some of those places are worth exposing to authors (proposal, "Templates").
- Templates are resolved by the engine every time a map starts (global definitions once per game). `{t_random_order: [...]}` replaces the object holding it by the shuffled list: it is not spliced into an enclosing list, so it only works as the whole value of a list key (here, `fruit_list`).

## Goals / Non-Goals

**Goals:**
- One place that knows the grammar (the engine's schema), so the editor's forms, template typing and validation cannot drift from the engine.
- Every edit made by the editor keeps every key, and every template reference, that it does not edit.
- New editors follow the existing patterns: mutable models with `extra`, `OnPush` components with signals, `updateJson` on the event bus.

**Non-Goals:**
- A generic form generator driven by the schema. Forms are written by hand per section, because the UX of each section (board, conditions tree) differs too much; the schema validates them and types the templates.
- Editing or previewing `appearance`.
- Reimplementing template resolution in the editor.

## Decisions

### D1. The engine owns a JSON Schema of the configuration
The game release publishes `snake-engine.schema.json` (JSON Schema 2020-12) next to `snake-engine.js` and `snake-engine.d.ts`, with one `$defs` entry per node type (for example `fruit_item`, `fail_strategy`, `condition`, `action`, `map_section`). The editor fetches it lazily from the same origin, through `EngineLoaderService`, and keeps a copy of the version it was built against in `app/engine/` (like the `.d.ts`) for its tests.
*Alternative:* an editor-owned schema. Rejected: it duplicates the grammar in a second repo and silently drifts on every engine release.

### D2. The engine resolves templates for the editor
Engine API 1.3.0 adds a pure function, `resolverConfiguracion(configuracion, { dispositivo, mapa })` (final name chosen in the game repo), that returns the configuration of one map for one device with every template, `t_repeat`, `t_complement` and `t_random_order` applied. The editor uses it to draw template-based items on the board, to expand `t_repeat` copies, to show "resolved value" previews and to validate against the schema.
*Alternative:* reimplementing resolution in TypeScript from the public documentation. Rejected: two implementations of a subtle algorithm (shallow overrides, parameter scoping, precedence by section) are bound to disagree.

### D3. A template's type lives in `_editor.kind`
Each `define_templates` entry the editor creates or types gets `_editor: { kind: "<$defs name>" }`. The engine ignores every key of a definition other than `template_name` and `template_value`, so the marker is invisible to the game (the same approach as `Quantity`'s `_editor.board_sync`). A template body may be partial (overrides and `t_complement` complete it), so a kind means "a full or partial value of that type".
Supported kinds in this change: `fail_strategy` and `fail_strategy_list`, `fruit_item`, `condition`, `action` and `action_list`, `map_section`, plus the value kinds needed by device-specific values (`number`, `quantity`, `axis_position`).

### D4. A field holds either a literal or a template use
Fields in the supported places are modelled as `Templatable<T>`: either a literal `T` or a template use (`name`, `parameters`, `overrides`, and whether it is a `base_template`). Every other modelled field that finds a template reference keeps the raw value and is shown read-only with a "set by template" badge. This is the fix for the data loss (round-trip spec). The guard for "is this a template use" is shared (`utils.ts`), so every model checks it before its `num` / `bool` reads.

### D5. One parameter-section model for global and map sections
`AdventureGlobalParameters` and `MapParameters` share a base, `SectionParameters`, with every key that is valid at both levels: `game_speed`, `dimensions`, `snake.size`, `fruit_required`, `simultaneous_fruits`, `limit_item_quantity`, `enemy_details.quantities`, `default_strategy_item_fail`, `on_start`, `on_finish`, `on_die`, `define_templates`. Global sections add `difficulty`, `lives` and `finish_game_when`. Map sections add `walls` and what depends on it (snake head and tail, enemy definitions, `fruit_list`). The section editor component is shared the same way, so a parameter is added once.
*Alternative:* adding the new keys to both classes separately. Rejected: it doubles every new field, its `OWNED_KEYS` entry and its editor.

### D6. Conditions and actions are recursive models with their own editors
`Condition` is a discriminated union (`literal`, `variable`, `is_true`, `is_not_true`, `and`, `or`, `secuency`, `compare_equal`, `verify_range`) and `NumericExpression` another one (`number`, `variable`, `add`, `multiply`, `minus`). Each node keeps its unknown keys like any other model. The builder is a recursive standalone component (one node per instance, with an add/replace/remove menu), and each node may be a template use of kind `condition`. Actions (`set_conditions`) are a flat list editor whose rows may be template uses of kind `action`.

### D7. A variable registry replaces the map-test scanner
A pure function walks the editor's model (and the raw values kept for templates) and returns every variable by scope (`global`, `map`, `life`), its inferred type (boolean or number, from its first use) and where it is read or set. The condition builder and the action editor use it for suggestions; the map-test dialog keeps its behaviour on top of it (`find-global-variables` becomes a filter over the registry).

### D8. Item archetypes on the board
An item whose value is a template use is drawn on the board at its resolved position (D2) with an archetype marker; its position overrides stay editable with the existing fruit tool. `t_repeat: n` is shown as one entry with a `×n` badge, not as `n` entries. `t_random_order` is a switch on the whole list ("shuffle the items on every map start"): while it is on, the list's order is shown but marked as not meaningful.

### D9. Fallback without the engine
If the engine (or its schema, or a 1.3.0 API) is not available, the editor still loads, edits and saves every section. What needs the engine degrades with a warning instead of blocking: template-based items are listed but not drawn, and schema validation is skipped. Map tests keep their own version check.

## Risks / Trade-offs

- [The change is large and spans two repos] → tasks are grouped in stages that each ship value on their own; the engine stage goes first and the editor stages after it can be merged one by one.
- [Schema and editor disagree after an engine release] → the editor's copy of the schema is checked in tests; `ENGINE_API_MAJOR` already rejects a different major.
- [Partial template bodies fail schema validation] → template bodies are validated against a "partial" variant of their kind (every property optional).
- [Recursive condition editor performance and change detection] → nodes are `OnPush` and immutable-on-publish (`list.update(l => [...l])`), as the rest of the editor.
- [Authors lose track of what a template-based value resolves to] → every template use shows its resolved preview (D2) next to the parameters.

## Migration Plan

No data migration: the stored `configuration` stays the engine's format; new keys are only added when the author uses them, and `_editor` markers are ignored by the engine. Rollback is a redeploy of the previous editor; adventures saved in between keep working in the game because they only contain engine keys plus `_editor` markers.

## Open Questions

- Final names of the engine's resolver function and schema file (chosen in the game repo; the editor only adapts its loader).
- Whether `base_template` names should be offered in the failure-strategy picker once the schema lists them (today they are preserved and shown read-only).
