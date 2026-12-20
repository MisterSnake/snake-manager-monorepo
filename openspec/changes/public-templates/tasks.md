# Tasks

> Prerequisite: `user-templates` implemented and archived (this change extends its `template-references` spec and its code).
> `[user]` tasks are done by the user; Claude gives the steps and waits for confirmation.
> No engine change: consolidation uses the engine's existing `resolverConfiguracion`.

## 1. Creator profiles (spec `creator-profile`, design D1, D6)

- [ ] 1.1 `CreatorProfile` model with unique `userId` and `nameKey`, routes `GET /creator-profile/me` and `POST /creator-profile` (once, non-empty, trimmed, unique ignoring case, no update); verify with route tests for "Name taken", "No rename" and an empty name
- [ ] 1.2 Creator name dialog in the editor, prefilled from the Auth0 profile name; verify with component specs for "First publication ever" and "Later publications"

## 2. Publishing (spec `public-templates`, design D2, D3)

- [ ] 2.1 `PublicTemplate` model with the indexes of D1 and parameter extraction from the body; verify with a model test that parameters (with and without default, optional) are listed
- [ ] 2.2 `POST /user-templates/:id/publish` with every check of D2 (owner, enabled, `source_hash`, profile, public name rules, no `user_template` left, hash differs, public dependencies, race-safe version), plus `GET /user-templates/:id/versions`; verify with route tests for every scenario of "When a user template can be published", "Public name on first publication", "Versions", "Checking public template dependencies on publication" and "Body sent with a reference left"
- [ ] 2.3 `consolidate.ts` in the editor (throwaway configuration, hidden markers, engine resolution); verify with specs using a fake resolver for the marker hiding and restoring, "Body sent with a reference left" and a body without references sent unchanged without the engine, and with a local script against the sibling game checkout (not in CI, the engine is private) for the three spike cases, "Fruit template using a user strategy list" and a nested chain of two user templates
- [ ] 2.4 Publish flow on the user template detail (save first, creator name, public name, consolidation, 409 alternatives, offer to disable earlier versions) and versions panel with enable/disable; verify with component specs for "Unsaved changes", "Disabled template", "Disabling earlier versions", "Disabled dependency with a newer version" and "Re-enabling a hidden version"
- [ ] 2.5 Update `CLAUDE.md` (publishing, consolidation through the engine, collections); verify the text matches the code

## 3. Public templates: states and pages (spec `public-templates`, design D6, D7, D8)

- [ ] 3.1 `GET /public-templates` (filters, `latest`, `mine`, no body or `user_id`), `GET /public-templates/:id` (410 when removed), `/alternatives` and `PATCH /public-templates/:id/state` (creator only, not from removed); verify with route tests for "Latest only", "Created by Me", "Another creator's template", "Creator disables a version" and that no response holds a body, account name or email
- [ ] 3.2 `scripts/set-public-template-state.js` with `--dry-run`; verify on a local database that "Moderation" holds (state `removed`, and the creator's state change is then refused); document it in `snake-api/README.md`
- [ ] 3.3 Public Templates list and detail pages with nav bar entry and route; verify with component specs for the filters, "Opening a detail" (no body shown) and the enable/disable actions shown only for `mine`
- [ ] 3.4 Update `CLAUDE.md` (Public Templates pages, states, moderation script); verify the text matches the code

## 4. Public references in adventures and user templates (spec `template-references` delta, design D4, D5, D8)

- [ ] 4.1 Expansion of `public_template` (`__pt_<id>`, transitive dependencies, disabled expands, removed or unknown fails); verify with unit tests for "Public template with a dependency" and "Playing with a removed template"
- [ ] 4.2 Validation on adventure and user template saves, and dependency list entries with name, creator and version; verify with route tests for "Map using a public template", "New use of a disabled public template", "Saving a map that holds a removed template" and "Converting with a public reference"
- [ ] 4.3 `TemplateUse` source `public` in every place; verify with model specs that each place round-trips a public reference unchanged
- [ ] 4.4 Picker: templates in use first, search dialog with creator, name and version filters and inspection, disabled only where used, removed never; verify with component specs for "Quick pick of a template in use" and "Searching"
- [ ] 4.5 Alerts for disabled public templates (with "Look for an update") and removed ones, and the expansion error in map test and Play; verify with component specs for "Looking for an update" and "Opening a map with a removed template"
- [ ] 4.6 Update `CLAUDE.md` (public references, picker, alerts); verify the text matches the code

## 5. Integration

- [ ] 5.1 `npm run lint`, `npm test` and `npm run build` in `snake-manager` and `npm test` in `snake-api` pass; verify in CI
- [ ] 5.2 [user] Locally, with two Google accounts: publish a Fruit template that uses a user strategy list, use it from the other account in a map, disable it and check that the map keeps it, run the moderation script with `removed` and check the alert and the play error; verify by observing each step
- [ ] 5.3 [user] Deploy the API, then the web app; verify that the Public Templates page lists the published template in production

## Workflow follow-up

- Archive this change after review.
