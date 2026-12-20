# Proposal

## Why

Templates live inside one adventure today (`define_templates` of its global or map sections), so an author who wants the same item or the same placement-failure strategy in several adventures has to rebuild it each time. Authors need a personal library of templates that any of their adventures can use, kept up to date in one place. This change is also the base that public, shared templates (change `public-templates`) build on.

## What Changes

- New MongoDB collection `user_templates`: a private, editable template owned by one user, with `name` (unique per user, case ignored), `description`, `enabled`, `template_type`, `template` (the body), `template_hash`, dates, and a list of the public templates it depends on. User templates are never deleted, only disabled.
- Two template types: **Fruit template** (`fruit_item`) and **Failure Strategy List** (`fail_strategy_list`). Bodies may declare parameters, as local templates do.
- New page **My Templates** in the nav bar: list, create (choosing the type), detail, edit and enable/disable a user template. The body is edited with the editor that local templates already use.
- An adventure refers to a user template with `{ user_template: "<id>", ... }`, written and allowed exactly where `{ template: "<name>", ... }` is (overrides, parameters, inside `t_complement`). The editor offers user templates of the matching type wherever it offers templates of that type today.
- **Expansion by the server.** The engine never sees a `user_template` reference: the API turns each one into a local template definition with a reserved name (`__ut_<id>`) and rewrites the reference to `{ template: "__ut_<id>" }`, so the engine applies parameters, overrides and combinations as it already does. Local templates are still handed to the engine as today. An adventure is expanded with its **author's** user templates, also when another user plays a published adventure. The editor gets the same expansion for its unsaved state (Play, map Test, previews, board).
- References stay live: editing a user template changes every adventure of its owner that uses it.
- **Stable map ids.** Each map, and the adventure's global section, gets an id stored in `_editor.id` that does not change when the map is renamed or moved.
- **Validation on save.** The API rejects a save that adds a reference to a disabled or unknown user template in a map or in the global section; a reference that the same map (same id) or the global section already had in the previous saved version stays valid. The server computes each section's dependency list from its references; the editor reads it and never writes it.
- **Alerts while editing**: a disabled user template in use is reported, and the section can keep using it.
- **Convert to user template**: a local template of a map or global section can become a user template; the local templates it uses are converted with it, and the section's uses are rewritten to the new user templates.
- Local template names starting with `__ut_` or `__pt_` are reserved and refused by the editor.
- **BREAKING (API):** `GET /adventures/:id` returns the expanded configuration, ready to play; the editor asks for the stored, unexpanded configuration explicitly. Callers that only play (the published list, the game's start selector) keep working unchanged.

## Capabilities

### New Capabilities
- `user-templates`: the personal template library: what a user template holds, the My Templates page (list, create, detail, edit, enable/disable), name rules, and converting a local template into user templates.
- `template-references`: how an adventure refers to library templates and what the engine receives: the reference form, server-side expansion (saved and unsaved configurations), stable section ids, dependency lists, the rule that a section may keep a disabled template it already used, validation on save, reserved names and the editing alerts.

### Modified Capabilities
- None. The behaviour of templates inside an adventure (`configuration-templates`, from change `editor-full-game-configuration`) is unchanged; library templates are offered next to local ones.

## Impact

- **snake-api**: new model and routes for user templates; template expansion module; `GET /adventures/:id` expands, with an explicit unexpanded mode for the owner; `PATCH /adventures/:id` validates references and stores the computed dependency lists; `POST` endpoint to expand an unsaved configuration.
- **snake-manager**: My Templates pages and nav bar entry; template-use pickers and models accept `user_template`; map and global section ids; expansion before Play, map Test, previews and board resolution; editing alerts; convert action in `template-library`; reserved-name check.
- **Engine**: no change. Expanded configurations only contain local templates.
- **Data**: existing adventures get section ids the first time the editor saves them; no migration script is required.
- **Order**: archive `editor-full-game-configuration` first (its `configuration-templates` spec is the base). `public-templates` follows this change.
