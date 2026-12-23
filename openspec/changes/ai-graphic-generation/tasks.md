# Tasks

> `[user]` tasks are done by the user; Claude gives the steps and waits for confirmation.
> Needs `graphic-templates`, `graphic-assignment` and engine 1.8.0 with its guide. Read the current Claude API documentation before writing the model client.

## 1. Model comparison (design D2, D5)

- [ ] 1.1 [user] Claude Console: organization, prepaid credits with automatic reload off, a workspace for this project and its API key, kept in `snake-api/.env` (never in the chat or the repository)
- [ ] 1.2 Prompt, output schema and copy of the guide in `snake-api/generation/`, with the test that compares the versions of guide and schema; verify the test passes
- [ ] 1.3 Script that asks for 20 varied graphics (every type, animated and static, head and body together) and saves results, validity, tokens and time; verify with one request before the full run
- [ ] 1.4 [user] Approve the cost of the full run
- [ ] 1.5 Run it with `claude-opus-5-6` and `claude-sonnet-5-6`; verify by reporting validity at the first and second attempt, cost and time per model, on a page with the previews
- [ ] 1.6 [user] Look at the previews and choose the starting model and effort; update the initial values in design D5 if they change

## 2. API: settings and limits (spec `graphic-generation-service`, design D4, D5, D6)

- [ ] 2.1 Settings module (App Configuration or environment variables, 5 minutes, last values, off when never read); verify with unit tests, with a fake store, for the scenarios of "Settings without a deployment" and "Settings store not available"
- [ ] 2.2 Daily use, reserved atomically and given back; verify with tests against the in-memory MongoDB for "Parallel requests", "Third retry" and "Service not available"

## 3. API: generation (spec `graphic-generation-service`, design D1, D2, D3, D8)

- [ ] 3.1 Model client: streaming, caching, structured output, time limit and each stop reason; verify with tests over a fake SDK client for a complete answer, a refusal, `max_tokens`, `schema_enforcement_failed`, no credits, rate limit and time limit
- [ ] 3.2 Generation model with deletion after 7 days, and the job with its check and one repair; verify with tests for "Repaired", "Wrong twice" and "API restarted"
- [ ] 3.3 The five routes; verify with route tests for "Long generation", "Another user's generation", "Repeated request", "Second request", "Oversized report" and that no response holds a problem's detail
- [ ] 3.4 `snake-api/README.md`, `.env` variables and `routes/route.rest`; verify the sample requests work with a real key

## 4. Editor: dialog (spec `graphic-generation`, design D7)

- [ ] 4.1 Service with polling and the quota; verify with specs for "Dialog closed while waiting" and for the end of polling when the user signs out
- [ ] 4.2 Request step, with the notice and the generations left; verify with component specs for "Effect", "Limit reached", "Switched off" and "Before generating"
- [ ] 4.3 Result step: previews, parameters, engine check, accept, reject and retry; verify with specs, over a stub engine, for "Trying a parameter", "Rejecting", "Name in use", "Graphic that cannot be drawn" and "Static graphic that moves"
- [ ] 4.4 Asking for a change, with the previous results; verify with specs for "Darker" and "Going back"
- [ ] 4.5 Head and body together; verify with specs for "Matching snake" and "Shared colour"

## 5. Editor: entry points (spec `graphic-generation`)

- [ ] 5.1 My Templates and section libraries; verify with specs for "From My Templates" and "Map template"
- [ ] 5.2 Graphic slots, items and zones included; verify with specs for "From a map's walls" and for a head slot that fills head and body
- [ ] 5.3 Create variant; verify with specs for "Variant of a user template" and that public templates do not offer it
- [ ] 5.4 Update `CLAUDE.md`; verify the text matches the code

## 6. Azure (spec `graphic-generation-service`, design D5, D6)

- [ ] 6.1 Check the current prices of Key Vault and App Configuration; verify by reporting them before anything is created
- [ ] 6.2 Bicep: identity, vault, store, roles and the parameter `graphicsGeneration`; verify with `az bicep build` and a `what-if` that changes nothing else
- [ ] 6.3 Steps in `infra/README.md`: first deployment, storing the key and the settings, second deployment, changing the model, switching off, renewing the key; verify the text against the template
- [ ] 6.4 [user] Follow those steps
- [ ] 6.5 Verify in production that the key is a vault reference, that a change of model applies within 5 minutes, and that switching off works

## 7. Integration

- [ ] 7.1 Lint, tests and build of both projects, and the image build; verify all pass
- [ ] 7.2 [user] Locally, with a real key: generate each type, ask for a change, force a failure and retry, create a variant, and publish a generated graphic
