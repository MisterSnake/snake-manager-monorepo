# Design

## Context

See proposal.md for the motivation. The current state that shapes this design:

- Map templates are local definitions (`define_templates`) that reach the engine unresolved; the engine resolves `{template: name}` by the section's visibility (map device, map general, global device, global general).
- User and public templates never reach the engine: `snake-api/templates/expand.js` rewrites each reference into a use of a local definition `__ut_<id>` / `__pt_<id>` placed in the global general section. `resolve.js` follows user references and refuses cycles between user templates only. Cycles between map templates are not checked by anyone.
- `templates/save.js` checks reserved names, references and disabled/removed templates per section, and writes each section's `template_dependency_list`.
- Converting a local template (`variables/template-conversion.ts`) creates one user template per local template reached, through `POST /user-templates/batch`.
- Publishing: the editor consolidates the body with the engine's resolver (`publish/consolidate.ts`), asks `POST /:id/publish-check` whether it is new, and sends it to `POST /:id/publish` with `source_hash`. `scripts/check-consolidation-with-engine.mjs` is run after each engine release.
- The editor uses `AdventureContext.expanded` for the check, the variable registry, previews, the board and the map test; it asks the server only when the configuration holds library references.

The engine does not change (a decision kept from the template library changes).

## Goals / Non-Goals

**Goals:**
- One flattening step, in the API, that turns inner templates into local definitions for the engine.
- Publishing without the engine.
- A single cycle check over every kind of template, in the API.

**Non-Goals:**
- Graphic templates.
- Inner templates of inner templates.
- Rewriting versions already published (they keep their consolidated bodies).
- Moving uses to a promoted template (a promotion copies; the author repoints uses by hand).

## Decisions

### 1. Storage: `inner_templates` next to the body

A map template definition becomes `{template_name, _editor: {kind}, template_value, inner_templates?: [definition]}`, where each inner definition has the same shape without `inner_templates`. User and public template documents get a field `inner_templates` (array, default empty) beside `template`. Inner bodies keep `template_parameter` markers like any template.

*Alternative*: inner templates inside the body (`template_value.inner_templates`). Rejected: it mixes a key the engine would read as a value key with the value itself, and every body editor would have to skip it.

### 2. Reference key `inner_template`, resolved relative to the container

`inner_template` joins `TEMPLATE_USE_KEYS` and `templates/references.js` (third kind). A reference is resolved against the container whose body or inner template holds it. Outside any container it is an error. `TemplateUse.source` gains `'inner'`, and `referenceTo(option)` writes it.

### 3. Expansion names: `__it_<n>_<inner name>`

`expand.js` numbers inner templates in a deterministic walk order of the configuration (sections in order, then user templates by id, then public templates by id), giving each `__it_<n>_<name>`. The counter makes names unique without parsing separators (a container named `a__b` cannot clash); the trailing name keeps engine messages readable. Definitions go:
- map template inner templates: appended to the `define_templates` of the section that defines the container, so they share its visibility, including device-specific containers;
- user and public template inner templates: to the global general section, next to `__ut_` / `__pt_`.

`inner_template` references inside the container and its inner templates are rewritten to `{template: "__it_<n>_<name>"}` (parameters and overrides kept, as `rewrite` does today), and `inner_templates` keys are removed. A user or public template used many times is defined once, so its inner templates are too.

*Alternative*: names built from the container's name (`__it_<container>__<inner>`). Rejected: ambiguous with names that contain `__`, and map template names are not unique across sections.

### 4. One template graph, one cycle check

A new module builds the graph of template uses for a configuration, with nodes for map templates (per resolution context), inner templates (per container), user templates and public templates, and edges for each use. Map template names are resolved per (map, device) context with the editor's precedence (map device, map general, global device, global general), so a name is an edge to the definition that context sees. A depth-first walk refuses the first cycle, naming its templates in order. The same module answers "direct use of its own container" and "inner name not held by the container".

It runs in `save.js` (adventure save), on user template save (replacing the user-only check of `resolve.js` there), and inside the publish flattening. Expansion still fails on a cycle, as today.

*Risk*: the precedence mirrors the editor's `visibleTemplates`, not the engine's code; see Risks.

### 5. Access rules checked by the API, mirrored in the editor

`save.js` and the user template routes refuse: a `{template}` use inside a user template's inner templates, a `user_template` use inside a public template's inner templates (impossible by construction, still checked on publish), an inner name the container does not hold, a direct use of the container, nested `inner_templates`, repeated inner names and reserved names (`__it_` added to `RESERVED_PREFIXES` and `RESERVED_TEMPLATE_PREFIXES`). The editor prevents the same through its pickers and name validation.

### 6. Shared flattening rule

The naming rule (proposal, `inner-templates` spec) runs in two places: the editor when converting a local template, and the API when publishing. Both implement the same small function: `(own inner templates, templates brought in with their inner templates) -> inner list + renames`, with reference rewriting. A shared table of cases is used by both test suites (`snake-api/test/fixtures/flatten-cases.json`, copied into the editor's specs) so they cannot drift.

*Alternative*: let the API also do conversions. Rejected: visibility of map templates per section and device, and the unsaved-changes rule, live in the editor already (`planConversion`).

### 7. Publishing built by the server

- `POST /user-templates/:id/publish-preview` returns `{template, inner_templates, renames, published}` built from the saved user template and the owner's templates it reaches (`resolveTemplates` + flattening). It replaces `publish-check`.
- `POST /user-templates/:id/publish` takes `{source_hash, public_name}`, rebuilds the same version, runs the cycle and public dependency checks over the body and inner templates, and stores `inner_templates`. A `body` field is refused with 400 so an old editor fails loudly.
- `parameters` of a public template stay those of its body. `publicTemplateResponse.js` adds `inner_templates: [{template_name, kind}]`, never bodies.
- `publish/consolidate.ts`, its spec and `scripts/check-consolidation-with-engine.mjs` are removed, with the CLAUDE.md paragraph about them.

### 8. Hash

`hashTemplate` takes `(body, innerTemplates)`: with an empty list it hashes the body alone (existing hashes stay valid); otherwise it hashes `{template, inner_templates}` canonically. Used for `template_hash`, `last_published_hash` and the preview's `published`.

### 9. Conversion in the editor

`planConversion` returns one item: the converted template with `inner_templates` = its own, plus every local template it reaches (any type) with their inner templates, renamed by the shared rule, and `{template: name}` uses between them rewritten to `{inner_template: newName}`. Uses of user and public templates stay. The editor creates it with `POST /user-templates` (the batch endpoint stays in the API, unused by the editor), removes only the converted definition and rewrites its uses (`applyConversion` unchanged in spirit). The disabled-user-template offer stays.

### 10. Editor model and UI

- `TemplateDefinition` gets `inner: TemplateDefinition[]` (loaded from and saved to `inner_templates`, kept in `OWNED_KEYS`); `TemplateLibrary` validates inner names per container.
- `template-definition-editor` gets an `inner` section (hidden for inner templates and in the public detail), reusing the library's collapsed list behaviour and the rename/remove use listing scoped to the container.
- `SectionContext.templateOptions` (and the user template detail's equivalent) gains the container's inner templates in an "Inner templates" group while editing inside that container, minus the one being edited.
- `AdventureContext.expand` asks the server when the configuration holds library references **or** any `inner_templates`; `findTemplateUses`, `applyTemplateRenames` and `variables/template-conversion.ts` walk inner bodies. The variable registry, check, previews and board already read the expanded configuration, so they follow inner templates without change.
- Promote buttons on each inner template; the copy and its siblings are computed by a small helper (siblings reached through `inner_template` uses).

## Risks / Trade-offs

- [The API's map template resolution mirrors the editor, not the engine] → The cycle check over-approximates only if the engine resolves differently; check the resolution order against the engine's configuration guide once, and add a task for it.
- [Adventures that already contain map template cycles can no longer be saved] → The error names the cycle; such adventures cannot play correctly anyway.
- [The naming rule exists in TypeScript and in JavaScript] → One shared fixture file of cases run by both test suites.
- [The first publication after this change of a template that uses user templates gets a new hash even if nothing changed] → Acceptable: it allows one extra version; the preview shows its content.
- [API and site must be deployed together] → Deploy the API first; the old editor's publish then fails with a clear 400 until the site is deployed minutes later.

## Migration Plan

1. Deploy the API (new fields default to empty; no data migration).
2. Deploy the site.
3. Rollback: redeploy both previous versions. User or public templates saved with inner templates are then ignored by the old code (the field is dropped by the old schema on the next save), so roll back only before authors start using inner templates.
