# Proposal

## Why

Writing a graphic for the engine by hand is too hard for an author: shapes, functions of time, colours and conditions in JSON. A language model can do it from a description. With `graphic-templates` and `graphic-assignment` in place, what is missing is a way to create a graphic template, and this change adds it.

## What Changes

- **Generate a graphic**: a dialog with a description, the type of element and the animation level (animated or static). Effects are always animated. The head and the body of a snake can be asked for together, so that they match.
- The API joins the request with a prompt that explains the graphics format, and asks Claude for the graphic and a description of it. The result is always a template, with the parameters worth changing and, where useful, inner templates.
- The author sees the preview and the description, tries the parameters, and **accepts**, **keeps for later**, **discards** or **asks for a change** in words. Accepting creates a map template or a user template.
- **Unused graphics**: a page, in the nav bar, with the generated graphics that were not used yet. **Save** moves one to My Templates and **Discard** deletes it for good. They do not expire, so a graphic that was paid for is not lost by leaving without saving.
- Wherever an adventure or a map chooses a graphic, the unused ones can be chosen too: the graphic is copied as a template of the section, and leaves the list when the section is saved.
- **Badges** in the nav bar: how many graphics reached Unused graphics, and how many templates reached My Templates, since the user last opened each list.
- When the graphic is not valid, the author can retry. The problem found goes back to the model; the author only sees that the generation failed.
- **Create variant**: a change asked for on one of the author's graphic templates gives a new template; the original stays as it is.
- 10 generations per user and day.
- The API key is stored in Azure Key Vault. The model, its effort, the daily limit and an on/off switch are in Azure App Configuration, changeable without a deployment.

## Capabilities

### New Capabilities
- `graphic-generation`: asking for a graphic, the result, accepting, changing, retrying, variants, the unused graphics with their badge, and the daily limit, as the author sees them.
- `graphic-generation-service`: secrets, settings, availability, limits on requests, privacy and records of the generation in the API.

### Modified Capabilities
- `user-templates`: My Templates can be filtered by type and ordered by name or date, and shows previews of the graphics; its entry in the nav bar has a badge with the new templates.

## Impact

- **snake-api**: `routes/graphicGenerations.js`, `routes/libraryNews.js`, models for generations, daily use and what each user has seen, the prompt and a copy of the engine's graphics guide, settings and model client; new dependencies `@anthropic-ai/sdk`, `@azure/app-configuration` and `@azure/identity`; `.env`, README.
- **snake-manager**: the generation dialog and its service, entry points in My Templates, the template libraries and the graphic slots; the Unused graphics page and the badges of the nav bar; CLAUDE.md.
- **Infrastructure**: Key Vault, App Configuration and a managed identity in `infra/main.bicep`; `infra/README.md`.
- **Cost**: prepaid credits in the Claude Console, without automatic reload. Estimated at 0.10 to 0.50 USD per generation, to be measured before building (group 1 of the tasks).
- **Privacy**: the author's description is sent to Anthropic. It is stored with the graphic until the author saves, uses or discards it.
