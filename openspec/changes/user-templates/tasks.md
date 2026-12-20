# Tasks

> Prerequisite: archive `editor-full-game-configuration`. Follow-up change: `public-templates`.
> `[user]` tasks are done by the user; Claude gives the steps and waits for confirmation.
> No engine change: everything is in this repo.

## 1. User template storage and API (spec `user-templates`, design D3, D4)

- [x] 1.1 Mongoose model `UserTemplate` (collection `user_templates`) with the fields of "User template data", `nameKey` and a unique `{ userId, nameKey }` index, plus a canonical-JSON SHA-256 helper for `template_hash`; set up API tests first (`node --test` as `npm test`, `supertest` and `mongodb-memory-server` as dev dependencies, the app exported without listening); verify with a Node test that equal bodies with different key order hash the same and a changed value hashes differently
- [x] 1.2 Routes `GET/POST /user-templates` and `GET/PATCH /user-templates/:id` behind `requireUser`, owner only, no delete, type fixed after creation, `type`/`enabled`/`ids` filters on the list; verify with route tests (supertest, test database) for both scenarios of "User template data", "Unique names per user" and "Hash follows saved changes", and that another user's id gives 404
- [x] 1.3 Cycle check on user template saves; verify with a route test for the "Cycle" scenario
- [x] 1.4 Add the new routes to `routes/route.rest` and to `snake-api/README.md`; verify the sample requests run against `npm run dev` (run as a script with the same requests against the Docker API)

## 2. Expansion and validation in the API (spec `template-references`, design D1, D2, D5)

- [x] 2.1 `templates/expand.js`: `collectReferences` and `expandConfiguration` (rewrite to `__ut_<id>`, global definitions, nested templates, cycle and unknown/foreign errors, removal of dependency lists and section `_editor`); verify with unit tests for every scenario of "Expanded configuration for the engine", "Templates that use other templates" and "Expansion uses the author's templates"
- [x] 2.2 Check that the engine accepts the expanded output: a local script (not in CI, the engine is private) resolves an expanded sample with the engine's `resolverConfiguracion` from the sibling game checkout; verify that the item with an override and a parameter resolves as with a local template, and that `t_random_order` is still unresolved in the expansion
- [x] 2.3 `GET /adventures/:id` expands with the owner's templates, and `?view=stored` returns the stored form (owner only); verify with route tests for both scenarios of "Playing returns the expanded configuration" and a 403 for `view=stored` by a non-owner
- [x] 2.4 `POST /adventures/:id/expand` (owner only); verify with a route test that an unsaved configuration with a new reference comes back expanded
- [x] 2.5 `PATCH /adventures/:id` validation: reserved names, unknown or foreign references, disabled templates allowed only where the same section id had them, computed `template_dependency_list` per section; verify with route tests for every scenario of "Disabled templates stay usable where already used", "Dependency lists computed by the server" and "Reserved local template names"
- [x] 2.6 Update `CLAUDE.md` (API section: new collection, expansion, `view=stored`, validation on save); verify the text matches the code

## 3. Editor: section ids and references (spec `template-references`, design D6, D7)

- [x] 3.1 `_editor.id` modelled on `GlobalMap` and the global configuration, generated on load when missing and kept through rename and reorder; verify with model specs for "Reordering keeps ids" and "Adventure saved before this change", and that the round-trip snapshot only changes by the new ids
- [x] 3.2 `AdventureService` reads the stored form (`view=stored`) when editing; verify with a service spec of the requested URL
- [x] 3.3 `TemplateUse` with source `local` | `user`: loads and saves `{ user_template: id, ... }` in every place a local use is accepted (strategy rows and lists, items and `t_complement`, item x/y, profile); verify with model specs that each place round-trips a user reference unchanged
- [x] 3.4 `UserTemplateService` (cached list in signals) and "My templates" options in `template-use-editor` by type, disabled ones only for sections whose stored list has them, "Missing template" for unknown ids; verify with component specs for "Picker offers library templates by type" and "Picker in another map"
- [x] 3.5 Reserved prefixes refused in `template-library`; verify with a component spec for "Author types a reserved name"
- [x] 3.6 `AdventureContext.expanded` from `POST /adventures/:id/expand` after load and save, and `check()`, `template-preview` and board resolution on it; verify with specs that a user-template item is drawn at its resolved cell and its preview shows the template's values, and that a failed expansion shows a single warning
- [x] 3.7 Map test expands the in-memory configuration before building the test, and the global-variable finder reads the expansion; verify with a spec for "Map test with a new reference" and one where a variable used only inside a user template is listed
- [x] 3.8 Update `CLAUDE.md` (templates, `TemplateUse` sources, `AdventureContext.expanded`, section ids); verify the text matches the code

## 4. My Templates pages (spec `user-templates`, design D8)

- [x] 4.1 Nav bar entry and routes `templates/mine`, `templates/mine/new` and `templates/mine/:id` behind `authGuardFn`; verify with a nav bar spec and a router spec
- [x] 4.2 List page (name, type, enabled, modification date, Create Template asking for the type); verify with component specs for "Opening My Templates" and "Creating a template"
- [x] 4.3 Detail page: edit name, description and body through `template-body` with parameters, enable and disable, no delete, unsaved-changes guard; verify with component specs for "Edit and save", "Disabling", "No delete action" and "Parameter in a body"
- [x] 4.4 Disabled-template alerts in the section editor; verify with a component spec for "Opening a map that uses a disabled template"
- [x] 4.5 Update `CLAUDE.md` (My Templates pages, nav bar); verify the text matches the code

## 5. Converting local templates (spec `user-templates`, design D3, D8)

- [x] 5.1 `POST /user-templates/batch` with temporary keys, all-or-nothing validation; verify with route tests that a clash in the second template creates none
- [x] 5.2 Convert action in `template-library`: chain collection, type and name checks, enabling disabled references, batch creation, rewriting uses in every section that sees them, removing the local definitions, saving; verify with component specs for every scenario of "Convert a local template into a user template", "Converting the local templates it uses" and "Converting with references to disabled user templates"

## 6. Integration

- [ ] 6.1 `npm run lint`, `npm test` and `npm run build` in `snake-manager`, and `npm test` in `snake-api`, all pass; verify in CI (`ci.yml`, with the new API test step added)
- [x] 6.2 [user] With `docker compose up -d --build` and `npm start`: create a Fruit template, use it in a map with an override, play from the list and test the map, disable it, check that the map keeps it and that another map cannot add it; verify by observing each step
- [ ] 6.3 [user] Deploy the API, then the web app; verify that an existing published adventure still plays from the published list and from the game's start selector

## Workflow follow-up

- Archive this change after review, then start `public-templates`.
