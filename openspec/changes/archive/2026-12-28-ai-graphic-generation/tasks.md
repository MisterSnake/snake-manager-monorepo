# Tasks

> `[user]` tasks are done by the user; Claude gives the steps and waits for confirmation.
> Needs `graphic-templates`, `graphic-assignment` and engine 1.8.0 with its guide. Read the current Claude API documentation before writing the model client.

## 1. Model comparison (design D2, D5)

- [x] 1.1 [user] Claude Console: organization, prepaid credits with automatic reload off, a workspace for this project and its API key, kept in `snake-api/.env` (never in the chat or the repository)
- [x] 1.2 Prompt, output schema and copy of the guide in `snake-api/generation/`, with the test that compares the versions of guide and schema; verify the test passes
- [x] 1.3 Script that asks for 20 varied graphics (every type, animated and static, head and body together) and saves results, validity, tokens and time; verify with one request before the full run
- [x] 1.4 [user] Approve the cost of the full run (approved: a reduced run of 7 requests per model, with a ceiling of 2 USD)
- [x] 1.5 Run it with `claude-opus-5-6` and `claude-sonnet-5-6`; verify by reporting validity at the first and second attempt, cost and time per model, on a page with the previews
  - Reduced run of 2026-12-23, effort `medium`, 1.34 USD in all. `claude-opus-5-6`: 7 of 7 valid at the first attempt, 0.13 USD and 47 s on average. `claude-sonnet-5-6`: 6 of 7, the other wrong twice (a bracket too many in `body_json`), 0.06 USD and 33 s
- [x] 1.6 [user] Look at the previews and choose the starting model and effort; update the initial values in design D5 if they change (chosen: `claude-opus-5-6` with effort `medium`, as D5 has)

## 2. API: settings and limits (spec `graphic-generation-service`, design D4, D5, D6)

- [x] 2.1 Settings module (App Configuration or environment variables, 5 minutes, last values, off when never read); verify with unit tests, with a fake store, for the scenarios of "Settings without a deployment" and "Settings store not available"
- [x] 2.2 Daily use, reserved atomically and given back; verify with tests against the in-memory MongoDB for "Parallel requests", "Third retry" and "Service not available"

## 3. API: generation (spec `graphic-generation-service`, design D1, D2, D3, D8)

- [x] 3.1 Model client: streaming, caching, structured output, time limit and each stop reason; verify with tests over a fake SDK client for a complete answer, a refusal, `max_tokens`, `schema_enforcement_failed`, no credits, rate limit and time limit
- [x] 3.2 Generation model with deletion after 7 days, and the job with its check and one repair; verify with tests for "Repaired", "Wrong twice" and "API restarted"
- [x] 3.3 The five routes; verify with route tests for "Long generation", "Another user's generation", "Repeated request", "Second request", "Oversized report" and that no response holds a problem's detail
- [x] 3.4 `snake-api/README.md`, `.env` variables and `routes/route.rest`; verify the sample requests work with a real key
  - Written. The requests were run through the routes with the answers of the model written by hand, at the user's request, to save credits; the call of `client.js` with a real key was confirmed by the user in production on 2026-12-28

## 4. Editor: dialog (spec `graphic-generation`, design D7)

- [x] 4.1 Service with polling and the quota; verify with specs for "Dialog closed while waiting" and for the end of polling when the user signs out
- [x] 4.2 Request step, with the notice and the generations left; verify with component specs for "Effect", "Limit reached", "Switched off" and "Before generating"
- [x] 4.3 Result step: previews, parameters, engine check, accept, reject and retry; verify with specs, over a stub engine, for "Trying a parameter", "Rejecting", "Name in use", "Graphic that cannot be drawn" and "Static graphic that moves"
- [x] 4.4 Asking for a change, with the previous results; verify with specs for "Darker" and "Going back"
- [x] 4.5 Head and body together; verify with specs for "Matching snake" and "Shared colour"

## 5. Editor: entry points (spec `graphic-generation`)

- [x] 5.1 My Templates and section libraries; verify with specs for "From My Templates" and "Map template"
- [x] 5.2 Graphic slots, items and zones included; verify with specs for "From a map's walls" and for a head slot that fills head and body
- [x] 5.3 Create variant; verify with specs for "Variant of a user template" and that public templates do not offer it
- [x] 5.4 Update `CLAUDE.md`; verify the text matches the code
- [x] 5.5 My Templates list: filter by type, Hide disabled (checked at first), order by name or date, and previews (asked by the user; spec `user-templates`); verify with specs for its scenarios

## 6. Azure (spec `graphic-generation-service`, design D5, D6)

- [x] 6.1 Check the current prices of Key Vault and App Configuration; verify by reporting them before anything is created
- [x] 6.2 Bicep: identity, vault, store, roles and the parameter `graphicsGeneration`; verify with `az bicep build` and a `what-if` that changes nothing else
- [x] 6.3 Steps in `infra/README.md`: first deployment, storing the key and the settings, second deployment, changing the model, switching off, renewing the key; verify the text against the template
- [x] 6.4 [user] Follow those steps
- [x] 6.5 Verify in production that the key is a vault reference, that a change of model applies within 5 minutes, and that switching off works

## 7. Integration

> 7.1 and 7.2 come after group 8.

- [x] 7.1 Lint, tests and build of both projects, and the image build; verify all pass (they passed before group 8, and again after it)
- [x] 7.2 [user] Locally, with a real key: generate each type, ask for a change, force a failure and retry, create a variant, and publish a generated graphic; then save, discard and choose unused graphics, leave a section without saving, and look at both badges

## 8. Unused graphics and badges (specs `graphic-generation`, `graphic-generation-service` and `user-templates`, design D10, D11)

> It changes what groups 3, 4 and 5 built: the model and routes, the generation service, and the dialog's Accept and Reject.

- [x] 8.1 API: `expires_at` instead of the 7 days for all, `ready_at`, and the old index dropped at start; verify with tests for "Failed generation", "Unused result" and a database that has the old index
- [x] 8.2 API: list, save, used and discard; verify with route tests for "Save repeated", "Save interrupted", "Saving a snake", "Head used", "Another user's graphic" and "Discarding one in progress"
- [x] 8.3 API: `library_visits` and the routes of `/library-news`; verify with route tests for "First time", "Arrival while reading", "Two new graphics", "New graphic discarded" and "Edited template"
- [x] 8.4 Editor: Unused graphics page and its entry in the nav bar, with previews drawn only while in view, Save, Discard with confirmation, and Retry; verify with specs for "Opening the list", "Save", "Name in use when saving", "Discard", "Discard not confirmed" and "Graphic that the engine refuses"
- [x] 8.5 Editor: the dialog's Discard (was Reject), accepting as a user template through the save, and following a generation in progress after a reload; verify with specs for "Discarding the result", "Page reloaded while waiting" and the ones of 4.3 and 4.5
- [x] 8.6 Editor: the group "Unused graphics" where a graphic is chosen, and the copy into the section; verify with specs for "Only the head", "Name taken in the map" and that it is not offered twice nor outside an adventure
- [x] 8.7 Editor: marking as used after the section is saved, also for what was accepted in the dialog; verify with specs for "Chosen and saved", "Chosen and cancelled", "Left without saving", "Template removed before saving" and "The list cannot be updated"
- [x] 8.8 Editor: badges of Unused graphics and My Templates; verify with specs for "Two new graphics", "Saved from Unused graphics" and "Converted from a map"
- [x] 8.9 Update `CLAUDE.md`, `snake-api/README.md` and `routes/route.rest`; verify the text matches the code
- [x] 8.10 Editor: Keep for later in the dialog; verify with a spec for "Keeping the result for later"
