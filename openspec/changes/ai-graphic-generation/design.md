# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- The API runs on Azure Container Apps with 0 to 1 replicas of 0.25 CPU. Its ingress ends a request after 240 seconds.
- The repository and the API's image are public, so neither may hold a secret. The graphics guide is public by decision: the format is already public through the schema.
- Only the engine, in the browser, can compile a graphic. The API can check its structure (`templates/graphics.js` of `graphic-templates`).
- Claude's structured outputs do not take recursive schemas, and a graphic's frames are recursive.
- Users sign up by themselves with Google, so every generation is a cost anyone can cause.

## Goals / Non-Goals

**Goals:**
- The author never sees JSON or a technical error.
- A model, a limit or the switch can be changed from the Azure portal.
- A failure never leaves a generation waiting for ever.

**Non-Goals:**
- Providers other than Anthropic. The model client is one module, so another could be added.
- A spending limit in the application. Prepaid credits without automatic reload are the limit.
- Generating items, maps or any other template.
- Using an image as a reference.

## Decisions

### 1. Generations are jobs, read by polling

`POST /graphic-generations` stores a generation and answers 202 with its id; the API works on it in the same process, and the editor asks for `GET /graphic-generations/:id` every 3 seconds.

| Route | Does |
|---|---|
| `POST /graphic-generations` | `{types, animated, description, request_id}`; with `base` it is a variant |
| `GET /graphic-generations/:id` | status and, when ready, the result |
| `POST /:id/retry` | `{problems}`: again after a failure |
| `POST /:id/modify` | `{instruction}`: a new generation from this result |
| `GET /graphic-generations/quota` | `{limit, used, available}` |

The routes of the unused graphics are in decision 10.

Status: `running`, `ready`, `declined`, `failed` or `unavailable`. A retry keeps the id; a change is a new generation. The polling keeps the replica alive. If it stops anyway, a generation still `running` after 10 minutes is read as `unavailable`. `request_id` makes a repeated click harmless. A generation without a result is deleted after 7 days; one with a result stays until its graphics are saved, used or discarded (decision 10).

*Alternatives*: one long request (cut at 240 seconds), a streamed one (lost when the connection drops), or a queue with a worker (more infrastructure than one replica needs).

### 2. The request to the model

- **System**: fixed instructions, then the engine's guide (`snake-api/generation/snake-engine.graphics.md`, copied from each engine release with the schema). It is the same for every request and marked for caching.
- **User**: type or types, animation level and the author's description, as data between tags. A change or variant adds the previous graphic with the instruction, and a repair or retry the answer that was wrong with its problems (both, for the repair of a change). Each request stands alone: no conversation is replayed.
- **Instructions**: always a template; two to six parameters that change what an author would want to change (main colours, size, speed), with label, type, range and default; inner templates for parts repeated in the graphic, self-contained; what each type can use (conditions for the snake, orientation, `{{x}}` and `{{y}}` only for walls); the limits; for a static graphic, nothing that depends on time; for head and body together, the same palette, parameters of the same names and defaults, and edges that join. The description for the author is written in the language they used.
- **Output**: structured, with a flat schema: `{outcome, message, graphics: [{type, name, description, body_json, inner_templates: [{name, type, body_json}], parameters: [...]}]}`. Bodies travel as JSON text because the format is recursive. `outcome: "declined"` with a `message` covers a request that is not a graphic.
- Streaming, `max_tokens` 64000, the configured effort, and an overall limit of 8 minutes.

Stop reasons other than a complete answer are handled apart and never parsed: a refusal is a `declined` request without a message, as retrying it would not help; `max_tokens` and `schema_enforcement_failed` are failures of the generation.

### 3. Two checks, one automatic repair

The API parses the bodies and runs `templates/graphics.js`. If something is wrong it asks the model once more, with the problems. If that fails too, the generation is `failed`. When it is ready, the editor resolves the graphic with its defaults and runs `revisarGrafica`, also checking that a static one is not animated. An error there shows the failed state, and its retry sends the problems.

Problems from the browser are untrusted: at most 20, each with a known code, a path of at most 200 characters and a detail of at most 300, and they go to the model as data. They are stored with the generation. The editor shows one general message; the details are never on screen nor in the API's responses.

### 4. Daily limit

`graphic_generation_usage` has one document per user and UTC day, raised atomically only while it is under the limit. The limit is reserved before calling the model.

| Action | Counts |
|---|---|
| Generate (head and body together too), change, create a variant | 1 |
| Automatic repair | 0, once per generation |
| Retry after a failure | 0 for the first two of a generation, then 1 |
| `unavailable` (no credits, service down, time limit, API restarted) | given back |
| `declined`, or refused by the model | 1 |

A retry of a generation that was `unavailable` is as the attempt it repeats: it counts, unless that one was a free retry.

A user has one generation running at a time. The reservation and this rule make the limit hold with parallel requests.

### 5. Settings

One module reads the settings and keeps them in memory for 5 minutes. With one replica that is at most 288 reads of the store a day, under the 1000 of the free tier.

| Key in App Configuration | Local variable | Initial value |
|---|---|---|
| `graphics:enabled` | `GRAPHICS_ENABLED` | `true` |
| `graphics:model` | `GRAPHICS_MODEL` | `claude-opus-5-6` |
| `graphics:effort` | `GRAPHICS_EFFORT` | `medium` |
| `graphics:daily-limit` | `GRAPHICS_DAILY_LIMIT` | `10` |

With `APP_CONFIGURATION_ENDPOINT` set, the store is read with the managed identity; otherwise the variables. If the store fails, the last values read stay in use. If it was never read, generation is off, so a failure cannot override the switch. A value that is not valid (an effort that does not exist, a limit that is not a whole number) is logged and the previous one kept. A model that the API does not accept makes generations `unavailable` and is logged as an error.

Changing the model may need another effort. The comparison of group 1 records which pairs were tried.

### 6. Secret and identity

A user-assigned managed identity for the Container App, with the roles Key Vault Secrets User and App Configuration Data Reader. The app's secret `anthropic-api-key` is a Key Vault reference without a version, given to the container as `ANTHROPIC_API_KEY`; a new version of the secret is picked up without a deployment. A user-assigned identity can have its roles before the app needs them, which a system-assigned one cannot.

Bicep creates the vault, the store and the roles, but not the values: a redeployment would reset them. A parameter `graphicsGeneration` (default false) adds the secret reference and the variables to the app, so the first deployment can create the vault, the user can store the key, and the second one can use it.

The key belongs to a workspace of its own in the Claude Console. Locally it comes from `.env`. Without a key, generation is unavailable and the rest of the API works.

### 7. The dialog

`graphic-generator` is opened from:

- My Templates and Unused graphics: creates a user template;
- a section's template library: creates a map template, or a user template if the author prefers;
- a graphic slot of `graphic-assignment`: the type is fixed, and accepting also chooses the new template there. From the snake's head or body, "head and body" can be chosen, and accepting fills both.

Steps: request, waiting (the dialog can be closed and the result found again), result. The result shows, for each graphic, its preview with parameters and its description, with an editable name, and Accept, Keep for later, Discard and Ask for a change. Keep for later leaves the generation in Unused graphics and clears the text of the request. Discard asks for confirmation and deletes the generation. For head and body, one parameter control moves both previews when they share the name, and both are accepted or discarded together.

Accepting a map template adds it to the section being edited, to be saved with it, and the generation stays in Unused graphics until then. Accepting a user template is the save of decision 10, so both or none of a pair are created. Parameters the author tried do not change the defaults; when accepting from a slot, they become the values of that use.

Create variant, on the author's own graphic templates (map and user), sends the stored graphic as `base`; the API checks it like any other. It is not offered on public templates.

### 8. Records

Each generation keeps its type, animation level, texts, model, effort, tokens (input, cached, output), duration, attempts, outcome and problems. The record goes with the generation: after 7 days without a result, or when its graphics are saved, used or discarded. Neither the key nor the prompt is logged. This is enough to measure cost and find what the guide explains badly.

### 9. Privacy

The dialog says that the description is processed by Anthropic, and asks for no personal data. The user's id is not sent. Claude Opus 5.6 needs 30 days of data retention at Anthropic.

### 10. Unused graphics

The page `templates/unused` lists the generations of status `ready`, and the one `running`. There is no second collection: a generation with a result *is* an unused graphic, and it is deleted when it stops being one.

| Route | Does |
|---|---|
| `GET /graphic-generations?type=&page=` | the user's `ready` and `running` ones with their graphics, newest first, 20 a page; `status=running` gives only the one in progress, to follow it after a reload |
| `POST /:id/save` | `{names}`, by type: creates the user templates and deletes the generation |
| `POST /:id/used` | `{types}`: takes those graphics out; without any left, deletes the generation |
| `DELETE /:id` | discards it; refused while it is `running` |

- **Expiry**: `expires_at` with a TTL index replaces the one over `createdAt`. It is set when a run starts and removed when the generation is `ready`. The old index `createdAt_1` is dropped when the API starts, if it exists, and generations that are already `ready` lose their date then; otherwise MongoDB would go on deleting them.
- **Saving without transactions** (the local MongoDB has none): the id of each new template is derived from the generation's id and the graphic's type, the templates are created with those ids, then the generation is deleted. A repeated save finds them and creates only what is missing, also when the first answer was lost and the generation no longer exists: it answers with the same templates if they are the user's; if not, 404. The names are checked before writing, and a name taken in between removes what this save created.
- **Used from a section**: the template copied into a section keeps, in the editor's memory and never in the saved JSON, the generation and type it came from. After a save of the adventure succeeds, the editor sends `used` for the templates of that section that are still in its saved library. If that fails nothing is undone: the graphic stays in the list. Deleting it when it is chosen was rejected, because leaving without saving would lose it, which is what this list is for.
- **The picker**: `graphic-slot` offers them in a group "Unused graphics" after the templates, only inside an adventure, where there is a section library to copy into. It asks for them by type when it is opened. Choosing one adds it with `GraphicLibrary.addGraphics`, with the next free name, and then works as any template of the section. Those already copied and not saved are left out.
- **Pairs**: taking one graphic out leaves `types` and `graphics` with the other, so that it can be saved, changed or retried alone.
- **Engine check**: the list checks each graphic with the engine when its row is drawn. One that fails offers Retry, as the dialog does, and Discard.

*Alternatives*: saving every result directly in My Templates (it cannot delete, so it would fill with rejected graphics), or keeping them for 7 days (a graphic that was paid for would be lost).

### 11. Badges

`library_visits` has one document per user with `unused_seen_at` and `templates_seen_at`, created with the present time when first asked for, so nothing that existed counts as new.

| Route | Does |
|---|---|
| `GET /library-news` | `{unused_graphics, user_templates}`: `ready` graphics with `ready_at`, and templates with `creation_date`, after each date |
| `POST /library-news/:list/read` | `{until}`: the newest arrival listed; the date never goes back |

A root service of the editor asks for them when the user signs in, when a generation ends, and after templates are created, saved, used or discarded; not by polling. A generation in progress found after a reload is followed again, so its badge appears too. A pair counts as 2. The badge has a text for screen readers ("2 new").

## Risks / Trade-offs

- [Unused graphics accumulate] → at most the daily limit for each user, 64 KB each; the user discards them.
- [Descriptions are kept longer than 7 days] → only with a result; Discard deletes them.
- [The record of the cost goes with a graphic that is saved or discarded early] → the Claude Console has the real cost.
- [Another tab creates something and the badge is late] → it is right at the next event or page load.
- [Cost grows with users] → daily limit, prepaid credits, the switch, and tokens recorded per generation.
- [Valid but ugly graphics] → the comparison of group 1 before building, a change in words, and rejecting.
- [Text in a description tries to redirect the model] → the output is only a checked graphic and a text shown as plain text; the prompt holds nothing secret.
- [The replica stops during a generation] → read as `unavailable` after 10 minutes, and the limit given back.
- [A copy of the guide older than the engine] → the guide and the schema are copied together, and a test compares the version in both.
- [Key Vault is not free] → its cost is by operation and there are very few; the budget alert already exists.
- [The free App Configuration tier can refuse requests before its limit] → last values kept.

## Migration Plan

1. Deploy Bicep with `graphicsGeneration=false`; the user stores the key and the settings.
2. Deploy Bicep with `graphicsGeneration=true`, then the API and the site.
3. To stop: set `graphics:enabled` to `false`. Everything else keeps working.

## Open Questions

- Whether the effort should start at another level: decided with the measurements of group 1, by changing a setting.
