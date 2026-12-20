# Design

## Context

- See proposal.md for the motivation. Requirements are in `specs/public-templates`, `specs/creator-profile` and the `template-references` delta.
- Builds on `user-templates`: the expansion module (`templates/expand.js`, the `__ut_<id>` rewrite), validation on `PATCH /adventures/:id` per section id, computed dependency lists, `TemplateUse` sources, `UserTemplateService`, the template picker, and the section editor's alerts. The `__pt_` prefix is already reserved there.
- The engine's public `resolverConfiguracion` resolves every template use in a configuration. A spike (see Decision D3) showed that it inlines a referenced template correctly, but replaces the outer body's own parameters with their defaults unless they are hidden from it first.

## Goals / Non-Goals

**Goals:**
- A published version never changes and never depends on anything private.
- The server re-implements no template combination: consolidation runs in the editor with the engine, and expansion only renames.
- The server decides every state rule; the client's checks are only for a better UI.

**Non-Goals:**
- An admin UI or roles: `removed` is set by a script.
- Hiding bodies from a determined user. The game receives expanded bodies, so "no JSON view" is a UI rule. The list and detail endpoints still leave bodies out, because the UI does not need them.
- Renaming creator names or public names.

## Decisions

### D1. Models
- `PublicTemplate` (collection `public_templates`): the fields of "Public template data" plus `creatorKey` (lowercased creator name), `nameKey` (lowercased template name) and `parameters` (`[{ name, default_value?, optional }]`), extracted from the body at publication for the detail page. Indexes: unique `{ user_template_id, template_version }`; `{ state, template_type, nameKey, template_version }` for the list; `{ user_id, nameKey }` for public-name uniqueness per creator.
- `CreatorProfile` (collection `creator_profiles`): `userId` (unique), `creator_name`, `nameKey` (unique). No update route.
- `UserTemplate.template_dependency_list` holds `{ kind: "public", id, name, creator_name, version }` entries computed on save.

### D2. Publication endpoint
To know whether to offer publishing, the editor consolidates a published template when it is opened or saved and asks `POST /user-templates/:id/publish-check` (`{ body }` → `{ published }`), so the hashing stays in the API.

`POST /user-templates/:id/publish` with `{ body, source_hash, public_name? }`:
1. Owner only. The template must be enabled, and `source_hash` must equal the stored `template_hash`, which proves the editor consolidated the saved state ("save first").
2. A creator profile must exist (409 `creator_name_required` otherwise).
3. `public_name` is required on the first publication only, refused afterwards, and unique per creator.
4. The body must have no `user_template` key, and the hash of the canonical body must differ from `last_published_hash`.
5. Public references are loaded transitively. A removed or unknown one returns 422 with its name. A disabled direct reference returns 409 with `{ id, alternatives: [available versions of the same user template, newest first] }`, so the editor can offer a replacement.
6. The public template is created with version `last_published_version + 1`. Then the user template is updated with a filter on its current `last_published_version`, which detects two publications racing. If that update matches nothing, the new public template is deleted and 409 is returned.
- `GET /user-templates/:id/versions`: the user template's public versions with their states (owner only).
- *Alternative:* consolidate on the server. Rejected: it would need the engine's combination rules on the server (see D3).

### D3. Consolidation in the editor
`app/publish/consolidate.ts`:
1. Loads the user templates the body reaches (`GET /user-templates?ids=`, nested).
2. Builds a throwaway configuration: definitions `__ut_<id>` in the global section, with the body placed where its type goes (a `fruit_list` item, or a map's `default_strategy_item_fail`) and its references rewritten.
3. Before resolving, renames the keys that must survive (`template_parameter`, `t_repeat`, `t_random_order`) to private markers, and restores them afterwards. `public_template` references are not template uses for the engine and stay as they are.
4. Runs `resolverConfiguracion`, reads the resolved body back, and sends it with the user template's `template_hash` as `source_hash`.

A body without `user_template` references is sent as it is, with no engine needed. With such references and no engine 1.3.0, publishing shows the usual engine warning and stops. The spike covered: an own parameter next to an inlined template, an own parameter passed into the inlined template, and an optional own parameter. The editor's specs cannot run the private engine, so they use a fake resolver, and a local script runs those cases against the sibling game checkout.

### D4. Expansion of public templates
`expandConfiguration` gets a second reference kind. `public_template: id` becomes `template: "__pt_<id>"`, and public bodies are loaded by id regardless of owner, following their own `public_template` references. `removed` or missing throws 422 naming the template. `disabled` expands normally.

### D5. Validation
- `PATCH /adventures/:id` and user template saves treat `public_template` references like user ones: a disabled one is allowed only where it was already present (same section id, or the same user template), and an added removed or unknown one is refused. A section that already held a reference that was removed later is saved, because blocking would stop the author from fixing other things. The editor reports it as invalid.
- Dependency list entries for public templates carry name, creator name and version, copied from the public template.

### D6. Public endpoints
- `GET /public-templates`: `state: available` only (`disabled=true` together with `mine=true` adds the user's disabled ones), paginated like `/adventures`. Filters: `creator` (case-insensitive prefix on `creatorKey`), `mine=true` (on `user_id`, never returned), `type`, `q` (name), `version`, `latest=true` (an aggregation keeping each `user_template_id`'s newest available version). Each item carries `mine: boolean`, has no body and no `user_id`.
- `GET /public-templates/:id`: the detail (no body), also for disabled ones (the editor shows names of templates in use). Removed ones return 410 with their name.
- `GET /public-templates/:id/alternatives`: the available versions of the same template, newest first.
- `PATCH /public-templates/:id/state` with `available` | `disabled`: creator only, refused when `removed`.
- `GET /creator-profile/me` and `POST /creator-profile` (once).

### D7. Moderation script
`snake-api/scripts/set-public-template-state.js <id> <removed|disabled|available> [--dry-run]`, run with the environment's `DATABASE_URL`, like `reassign-adventure-owner.js`. Restoring from `removed` is possible only through the script.

### D8. Editor
- Routes `templates/public` and `templates/public/:id`, and a nav bar entry. List filters: creator text or "Created by Me" (chosen at first, to load less; with it, "Show disabled templates"), type, version number or "Latest". The detail shows the fields and the parameters, plus enable/disable when `mine`.
- The user template detail gets Publish and a versions panel. Publish flow:
  1. Unsaved changes: ask to save.
  2. Creator name dialog if there is no profile, suggesting the Auth0 profile name.
  3. Public name dialog on the first publication.
  4. Consolidate and publish.
  5. On 409 with alternatives: offer them, replace the reference in the user template, and ask to save and publish again.
  6. On success: offer to disable the earlier available versions.
- `TemplateUse` source `public`. `template-use-editor` lists first the public templates of the section's stored dependency list (names from `GET /public-templates/:id`), and a "Search public templates" panel that opens in place, so it also works inside the item dialog (filters creator, name, version; inspect shows description and parameters).
- Alerts in the section editor for disabled public templates (with "Look for an update", which fetches alternatives and rewrites every use of that id in the section, leaving it to be saved or cancelled), an information message with the same action for enabled ones that have a newer version (found with the alternatives request) and for removed ones (invalid map). The map test and Play show the expansion's 422 message.

## Risks / Trade-offs

- [The consolidation trick depends on the engine leaving unknown keys alone] → Run the local consolidation script after each engine release (add it to the engine-update steps in `CLAUDE.md`). If it fails, the fallback is a dedicated engine function (would be engine API 1.4.0).
- [A removed template breaks published adventures of other authors] → This is intended for emergencies. The play error names the template so authors know what to replace.
- [Creator names can be squatted or offensive] → Moderation fixes them by hand in the database. Names are fixed, so no rename flow.
- [Public bodies reach players' browsers] → Accepted: a UI rule only (Non-Goals).
- [`latest` aggregation cost] → Indexed on `state`/`type`, and the lists are paginated.

## Migration Plan

- New collections only. Deploy the API before the web app.
- Rollback before anyone publishes is free. After that, adventures with `public_template` references stop playing on an older API, so roll back the web app only.
