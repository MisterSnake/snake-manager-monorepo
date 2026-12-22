# Tasks

> `[user]` tasks are done by the user; Claude gives the steps and waits for confirmation.
> No engine change. Publishing stops depending on the engine.

## 1. Data and references in the API (spec `inner-templates`, `template-references` delta, design D1, D2, D5, D8)

- [ ] 1.1 `inner_template` as a third reference kind in `templates/references.js`, resolved relative to its container; verify with unit tests that references inside a container's body and inner templates are found and one outside any container is reported
- [ ] 1.2 `inner_templates` field (default empty) in `models/userTemplate.js` and `models/publicTemplate.js`, accepted by user template create and update with the shape checks (unique non-empty names, no nested lists, reserved prefixes including `__it_`); verify with route tests for "Repeated inner name", "Nested inner list" and "Reserved inner template name"
- [ ] 1.3 `hashTemplate(body, innerTemplates)` (body alone when the list is empty); verify with unit tests for "Inner template edited" and "Template saved before inner templates existed"
- [ ] 1.4 `__it_` in `RESERVED_PREFIXES` and in the adventure save's name checks, which also walk inner lists; verify with route tests for "Reserved inner template name" on an adventure save
- [ ] 1.5 Update `snake-api/README.md` (fields, reference form); verify the text matches the code

## 2. Template graph and cycle check in the API (spec `inner-templates`, design D4, D5)

- [ ] 2.1 [user] Confirm against the engine's configuration guide the order in which the engine resolves a template name (map device, map general, global device, global general), including names used inside a global template's body from a map; verify by reporting the answer, and adjust D4 if it differs
- [ ] 2.2 Graph module: map templates per (map, device) context, inner templates per container, user and public templates; refuses cycles naming the path, a direct use of the container, an unknown inner name, and the access rules by container kind; verify with unit tests for every scenario of "Template cycles are refused", "Who may use an inner template" and "What an inner template may use"
- [ ] 2.3 Run it on adventure saves (`save.js`) and user template saves (replacing the user-only cycle check there); verify with route tests for "Cycle between map templates", "Cycle through an inner template of a user template" and "Container reached without a cycle"

## 3. Expansion (spec `inner-templates`, `template-references` delta, design D3)

- [ ] 3.1 `expand.js` defines each inner template as `__it_<n>_<name>` (map template inner templates in the container's section, user and public ones in global general), rewrites `inner_template` uses and drops `inner_templates`; verify with unit tests for "Map template with an inner template is played", "Device-specific containers", "Container uses its inner template" (parameters kept) and a user template used twice defining its inner templates once
- [ ] 3.2 Update `CLAUDE.md` (inner templates, `__it_`, expansion, the graph check); verify the text matches the code

## 4. Publishing built by the server (spec `public-templates` delta, design D6, D7)

- [ ] 4.1 Flattening function with the naming rule, and the shared fixture `snake-api/test/fixtures/flatten-cases.json`; verify with unit tests over the fixture covering "Clashing inner names", "Template brought in clashes with an inner template", a still-clashing prefixed name (numeric suffix) and reference rewriting with parameters
- [ ] 4.2 `POST /user-templates/:id/publish-preview` (replaces `publish-check`) and `POST /:id/publish` without `body` (400 when one is sent), storing `inner_templates`, with cycle and public dependency checks over the whole version; verify with route tests for every scenario of "User templates become inner templates on publication", "When a user template can be published", "Versions" and "Used user template edited later"
- [ ] 4.3 `publicTemplateResponse.js` returns inner templates as names and kinds only; verify with a route test that no response holds an inner body
- [ ] 4.4 Editor publish flow uses the preview (inner templates, renames, published) and sends `{source_hash, public_name}`; remove `publish/consolidate.ts`, its spec and `scripts/check-consolidation-with-engine.mjs`; verify with component specs for "Preview with renames", "Unchanged since the last version" and "Publishing does not need the engine" (no engine loaded)
- [ ] 4.5 Public template detail lists inner template names and types; verify with a component spec for "Opening a detail"
- [ ] 4.6 Update `CLAUDE.md` and `snake-api/README.md` (publishing, preview, removal of the consolidation and its engine check); verify the text matches the code

## 5. Editor model and expansion (spec `inner-templates`, `configuration-templates` delta, design D2, D10)

- [ ] 5.1 `TemplateDefinition.inner` loaded from and saved to `inner_templates` (in `OWNED_KEYS`), inner name validation per container, `__it_` in `RESERVED_TEMPLATE_PREFIXES`; verify with model specs for "Map template with an inner template" (round trip), "Repeated inner name" and "Reserved inner template name", and the `globalAdventure.spec.ts` snapshot unchanged for adventures without inner templates
- [ ] 5.2 `inner_template` in `TEMPLATE_USE_KEYS`, `TemplateUse.source` `'inner'` and `referenceTo`; verify with model specs that every template-use place round-trips an inner reference with parameters and overrides
- [ ] 5.3 `AdventureContext.expand` asks the server also when the configuration holds inner templates; verify with a spec for "Preview of a map template with an inner template"
- [ ] 5.4 `findTemplateUses` and `applyTemplateRenames` walk inner bodies; verify with specs for "Use inside an inner template" and inner template renames scoped to their container

## 6. Editor UI (spec `inner-templates`, `configuration-templates` delta, design D10)

- [ ] 6.1 Inner templates list in `template-definition-editor` (collapsed when loaded, open when added, count in the collapsed header, hidden inside an inner template), in `template-library` and in `user-template-detail`, also below a map section template's editor; verify with component specs for "Adding an inner template", "Map section template", "Loaded inner templates" and "Collapsed by default"
- [ ] 6.2 "Inner templates" group in the pickers while editing inside a container, without the one being edited; verify with component specs for "Picker inside an inner template" and "Picker outside the container"
- [ ] 6.3 Rename and remove an inner template listing its uses within the container; verify with a component spec for "Renaming" (inner)
- [ ] 6.4 Update `CLAUDE.md` (inner template editing, pickers); verify the text matches the code

## 7. Promotion and conversion (spec `inner-templates`, `user-templates` delta, design D6, D9)

- [ ] 7.1 Editor copy of the flattening rule, run against the shared fixture; verify with a spec that reads the same cases as the API's tests
- [ ] 7.2 `planConversion` creates one user template whose inner templates are the local templates it reaches (any type) and their inner templates, renamed by the rule; `POST /user-templates` instead of the batch; only the converted definition is removed; verify with specs for every scenario of "Converting the local templates it uses" and the existing "Convert a local template into a user template" scenarios
- [ ] 7.3 Confirmation lists what is brought along and the renames; verify with a component spec for "Summary before confirming"
- [ ] 7.4 Promote an inner template into a map template (container's section) or a user template (Fruit template or Failure Strategy List), copying the siblings it reaches, with an editable proposed name refused on clash; verify with component specs for "Promoting to a map template", "Type that cannot be a user template" and "Clashing name"
- [ ] 7.5 Update `CLAUDE.md` (conversion, promotion); verify the text matches the code

## 8. Integration

- [ ] 8.1 `npm run lint`, `npm test` and `npm run build` in `snake-manager` and `npm test` in `snake-api` pass; verify in CI
- [ ] 8.2 [user] Locally: build a map template with two inner templates that use each other, play it and test the map; convert it to a user template that uses a local condition; publish a user template that uses another one with a clashing inner name, check the preview's renames, and use the public version from another account; try a cycle and check the message; verify by observing each step
- [ ] 8.3 [user] Deploy the API, then the web app; verify that publishing works in production and that an existing adventure still plays

## Workflow follow-up

- Archive the change after the user's checks 8.2 and 8.3.
