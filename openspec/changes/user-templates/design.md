# Design

## Context

- See proposal.md for the motivation. Requirements are in `specs/user-templates` and `specs/template-references`.
- The engine resolves local templates (`define_templates` plus `{ template: name }` uses, with parameters, overrides, `t_complement`, `t_repeat`, `t_random_order`) every time a map starts. `t_random_order` is shuffled at that moment, so local templates must reach the engine unresolved. The engine's public `resolverConfiguracion` gives the editor the same resolution, and `AdventureContext.check()` / template previews / the board run it on the configuration as last saved.
- The API stores `configuration` as a schemaless object and `PATCH /adventures/:id` replaces it whole. `GET /adventures/:id` is used by the editor (to edit and to Play), by the published list, and by the game's start selector in the private game repo.
- Maps are identified today only by their position and a `name` that can repeat.
- Depends on `editor-full-game-configuration` (template library, `TemplateUse`, `template-use-editor`, `template-body`, section editor); archive it first.

## Goals / Non-Goals

**Goals:**
- One server-side implementation of the reference rewrite, used for playing and for the editor's unsaved state.
- The engine is not changed.
- The server is the authority for what a section may refer to; nothing the client writes (dependency lists, flags) is trusted.

**Non-Goals:**
- Public templates, publishing and creator names (change `public-templates`). This change leaves `template_dependency_list` of a user template always empty and the expansion code ready to take a second reference kind.
- Template types other than Fruit template and Failure Strategy List.
- Copying maps (not supported by the editor).

## Decisions

### D1. A library reference becomes a local template
Expansion walks the configuration, and for every object with a `user_template` key it replaces that key with `template: "__ut_<id>"`, keeping every other key (overrides, parameters, `t_repeat`). A use with parameters is written as a local one, `{ user_template: { template_name: "<id>", ...parameters } }`, and becomes `{ template: { template_name: "__ut_<id>", ...parameters } }`. It then adds one definition `{ template_name: "__ut_<id>", template_value: <body> }` per template reached to `general_configurations.general.define_templates` (created if missing), which every map and device sees, following references inside bodies (D2). Finally it removes every `template_dependency_list` and the `_editor` key of maps and of `general_configurations`.
- *Alternative:* inline each body at its use. Rejected: overrides, parameters and `t_complement` would have to be re-implemented on the server and could drift from the engine.
- *Alternative:* definitions next to each use. Rejected: one global place is simpler and the `__ut_<id>` names cannot collide.
- Reserved prefixes `__ut_` and `__pt_` (the second for `public-templates`) are refused in local definitions by the editor (template-library name check) and by `PATCH`.

### D2. Expansion module in the API
`snake-api/templates/expand.js` exports `expandConfiguration(configuration, ownerId, loader)`. The loader fetches user templates by id restricted to `ownerId` (one query per level of nesting, batched with `$in`). Cycles are detected with the set of ids on the current path. Failures throw a 4xx error (`422`) whose message names the template, so the central JSON error handler returns it. The same module exposes `collectReferences(configuration)`, used by validation (D5).

### D3. Endpoints
- `GET /adventures/:id`: returns the configuration expanded with the **owner's** templates. `GET /adventures/:id?view=stored` returns the stored form, owner only (403 otherwise). Callers that only play stay unchanged, including the game's start selector, so the game repo needs no change.
- `POST /adventures/:id/expand` with `{ configuration }`: owner only; expands that configuration with the requester's templates and returns it. The editor uses it for its unsaved state.
- `GET/POST /user-templates`, `GET/PATCH /user-templates/:id`: owner-only CRUD without delete. `GET /user-templates` takes optional `type` and `enabled` filters and returns the list without bodies; `?ids=a,b` returns the given ids (bodies included) for the editor's pickers and alerts.
- `POST /user-templates/batch`: creates several templates at once for the conversion (D8). It takes temporary keys so the new templates can refer to each other, validates everything (names, types, cycles) before inserting, and returns the map from temporary key to new id.

### D4. User template model
Mongoose model `UserTemplate`, collection `user_templates`: `userId`, `name`, `nameKey` (lowercased, trimmed), `public_name`, `enabled`, `description`, `template_type` (enum `fruit_item`, `fail_strategy_list`), `template`, `template_hash`, `last_published_hash`, `last_published_version`, `template_dependency_list`, with timestamps mapped to `creation_date` / `modification_date`. A unique index on `{ userId, nameKey }` enforces unique names. `template_hash` is the SHA-256 of a canonical JSON of the body (keys sorted), computed on every save that sends a body. The type is fixed after creation (PATCH refuses a type).

### D5. Validation on save and dependency lists
`PATCH /adventures/:id` with a configuration:
1. Refuses reserved local names.
2. Collects the references of each section: the global section is `general_configurations` (all devices, its templates included), and each map is keyed by its `_editor.id`. A map without an id is treated as new.
3. Loads the referenced templates. An unknown or foreign id refuses the save.
4. For each disabled template referenced by a section, the save is accepted only if the previously stored configuration had a section with the same id that referenced it.
5. Writes each section's computed `template_dependency_list` (`{ kind: "user", id, name }`) over whatever the client sent, then saves.

A nested reference (a user template used through another one) does not count as the section's own: only direct references are checked and listed. This means a disabled template stays usable by a template that already used it.
- *Alternative:* the client's `validated` flag. Rejected: the client writes the JSON.

### D6. Section ids
The editor models `_editor.id` on `GlobalMap` and on the global configuration. On load, a section without an id gets `crypto.randomUUID()`, so the id is written on the next save. Ids are kept through renames and reorders because they live in the map model. `_editor` keeps its other keys through the usual `extra` mechanism.

### D7. Editor: references, pickers and previews
- `TemplateUse` gains a source (`local` | `user`) and the id. It reads and writes `{ user_template: id, ... }` wherever it reads `{ template: name, ... }`. `editableUse` accepts both.
- A `UserTemplateService` caches the user's template list (signals) and loads it on first use. `template-use-editor` adds the user templates of the matching type to its options, grouped under "My templates", with disabled ones only for sections that already list them in their stored `template_dependency_list`. A reference whose id is not in the cache shows as "Missing template".
- `AdventureContext` keeps `expanded`, the server expansion of the configuration as last loaded or saved, requested after each load and save. A configuration (or value) without library references is used as it is, without a request: its expansion would only drop editor keys. `check()`, `template-preview` and the board's resolution run on `expanded`. While it is loading, or when it failed, previews show "not available" and the failure is shown once.
- Play from the adventure list and the published list keep using `GET /adventures/:id`. The map test sends the in-memory configuration to `POST /adventures/:id/expand` first, then builds its test configuration from the result (map index, global variables). The global-variable finder reads the expanded configuration, so variables used inside user templates are listed.

### D8. My Templates pages and conversion
- Routes `templates/mine` (list) and `templates/mine/:id` (detail and edit, or `new?type=`) behind `authGuardFn`, plus a nav bar entry. The body is edited with `template-body` for the chosen kind, so it gets the same type editor and parameter handling as local templates. Partial-schema validation runs when the engine tools are available. A `canDeactivate` guard asks before leaving with unsaved changes.
- Conversion lives in `template-library`. It uses `findTemplateUses` and the template registry to collect the local chain, checks types and name clashes against the cached list, asks to enable any disabled user template it refers to, then calls `/user-templates/batch`. After that it rewrites the uses in every section that sees the converted templates, removes the local definitions, and saves the adventure through the usual `updateJson` flow.

### D9. Alerts
The section editor shows, above its cards, one alert per disabled user template among the section's stored `template_dependency_list`, using the states from `UserTemplateService`.

## Risks / Trade-offs

- [Every save, load and map test adds a call to the API] → The configurations are small. The expansion is one query per nesting level, and previews keep working on the last expansion while a new one loads.
- [Conversion creates the user templates but the adventure save then fails] → The new templates stay in My Templates and nothing is lost. The editor reports it and the author can retry the save.
- [An editor from before this change opens an adventure through `GET /adventures/:id` and saves the expanded form] → It cannot happen once the web app and the API are deployed together: deploy the API first, then the web app. Until then no adventure holds references.
- [Live references let an owner break their own adventures by editing a template] → This is intended (proposal). The configuration check runs on the expanded configuration and shows the problems in the editor.
- [`_editor` keys at map level reach the engine's schema check] → Expansion removes them before the check and before the engine.

## Migration Plan

- No data migration: sections get ids on their next save, and `user_templates` starts empty.
- Deploy the API (new collection, indexes created by Mongoose) before the web app. Rollback means redeploying the previous web app and then the previous API. Adventures saved with references would then not play until the change is redeployed, so roll back only before authors start using user templates.
