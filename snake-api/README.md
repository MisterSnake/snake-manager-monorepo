# snake-api

Express 5 + Mongoose 9 REST API that stores Snake game adventures. Requires Node >= 22 and MongoDB.

## Setup

```
npm install
```

Create `snake-api/.env` (gitignored):

```
DATABASE_URL=mongodb://localhost:27017/snakeDb
OAUTH_DOMAIN=dev-a7qrfvf5.au.auth0.com
OAUTH_AUDIENCE=https://snake-development-api-endpoint
PORT=3000
# Optional: comma-separated Auth0 client ids allowed to call the API
# (editor + game selector). Unset accepts any client of the tenant.
# OAUTH_ALLOWED_CLIENTS=<editor client id>,<game client id>
# Optional: comma-separated origins allowed by CORS. Unset allows any origin.
# CORS_ORIGINS=http://localhost:4200
```

For production use the production database and `OAUTH_AUDIENCE=https://snake-test-api-endpoint`.

## Run

```
npm run dev     # nodemon, restarts on changes
npm start       # node app.js
```

Expect `Connected to database` and `Server Started on port 3000`. If MongoDB isn't reachable, the process exits with "Database connection error".

## Docker

From the repository root, start MongoDB and the API together on `http://localhost:3000` (needs `snake-api/.env`):

```
docker compose up -d --build
curl http://localhost:3000/health      # {"status":"ok","db":"connected"}
docker compose logs -f api
docker compose down                    # add -v to also delete the data
```

Compose overrides `DATABASE_URL` and `PORT` from `.env`, so the container always uses the local Mongo. If port 3000 or 27017 is taken, set `API_PORT` or `MONGO_PORT`.

To build only the API image (configured entirely with environment variables, runs as the `node` user, never contains `.env`):

```
docker build -t snake-api snake-api
```

## Endpoints

`GET /health` needs no token and returns `{ "status": "ok", "db": "connected" | "connecting" | "disconnected" }`.

All `/adventures`, `/user-templates`, `/public-templates` and `/creator-profile` routes need `Authorization: Bearer <Auth0 access token>`; no token or a bad one returns a JSON 401.

| Method | Path | Description |
|---|---|---|
| GET | `/adventures/mine` | The caller's adventures (published and drafts), plain array |
| GET | `/adventures` | Published adventures, paginated. Query: `page`, `limit` (max 100), `q`, `from`, `to`, `sort` (`date`\|`name`), `order`. Returns `{ items, page, limit, total, totalPages }` |
| GET | `/adventures/:id` | One adventure, its configuration ready to play (expanded with the owner's user templates and the public ones; 422 naming a removed public template). Drafts and `userId` are visible only to the owner. `?view=stored` (owner only) returns the stored form |
| POST | `/adventures/:id/expand` | Owner only. Expands `{ configuration }`, saved or not, as playing would |
| POST | `/adventures` | Create (`{ name }`) |
| PATCH | `/adventures/:id` | Owner only. Applies `name`, `description`, `configuration`, `ready`. Checks the configuration's template references |
| DELETE | `/adventures/:id` | Owner only |

### User templates

The caller's template library. Other users' templates answer 404. There is no delete: a template is disabled.

| Method | Path | Description |
|---|---|---|
| GET | `/user-templates` | Plain array without bodies. Query: `type`, `enabled`, `ids=a,b` (those templates, with bodies) |
| GET | `/user-templates/:id` | One template |
| POST | `/user-templates` | Create: `{ name, template_type, template, inner_templates?, description?, parameter_info? }`. Types: `fruit_item`, `fail_strategy_list` and the graphic types (see below) |
| POST | `/user-templates/batch` | Create several, all or none: `{ templates: [{ key, name, template_type, template, inner_templates? }] }`. Bodies refer to each other by `key`; returns `{ ids: { key: id } }` |
| PATCH | `/user-templates/:id` | Applies `name`, `description`, `enabled`, `template`, `inner_templates`. The type cannot change, nor the content of a graphic (422) |
| GET | `/user-templates/:id/versions` | Its published versions, newest first |
| POST | `/user-templates/:id/publish-preview` | → `{ template, inner_templates, parameter_info, renames, published }`: the version publishing would create, the inner templates renamed in it, and whether it is the one published last |
| POST | `/user-templates/:id/publish` | Publish a new version: `{ source_hash, public_name? }` (see below). A `body` is refused (400) |

Names are unique per user, ignoring case (409). A configuration or a template body refers to a user template with `{ "user_template": "<id>" }`, or `{ "user_template": { "template_name": "<id>", ...parameters } }`. Expanding turns each into a local template named `__ut_<id>`; the `__ut_`, `__pt_` and `__it_` prefixes are reserved. A save is refused (422) for an unknown reference, a cycle, or a disabled template added to a section (`general_configurations`, or a map by its `_editor.id`) that did not already use it. The server writes each section's `template_dependency_list`.

### Inner templates

A local template (`define_templates`), a user template and a public template may hold `inner_templates`: its own building blocks, each written like a local template definition, `{ template_name, _editor: { kind }, template_value }`, with a name unique in its container and no inner templates of its own. Only the container's body and its other inner templates use one, with `{ "inner_template": "<name>" }` or `{ "inner_template": { "template_name": "<name>", ...parameters } }`, and the same options as `template`. An inner template never uses its container directly; besides its siblings, one of a local template may use local, user and public templates, one of a user template user and public templates, and one of a public template public templates. A save that breaks a rule, uses an inner template elsewhere, or holds a chain of template uses (local, inner, user or public) that comes back on itself is refused (422) with a message that names it (`templates/graph.js` resolves local names per map and device, as the engine does).

Expanding gives each inner template a local definition `__it_<n>_<name>`: next to its container for a local template, in the global general section for a user or public one. A user template's `template_hash` covers its body and its inner templates (the body alone while it has none).

### Graphics

The types `graphic_snake_head`, `graphic_snake_body`, `graphic_item`, `graphic_enemy`, `graphic_wall` and `graphic_effect` hold a drawing of the game. `templates/graphics.js` checks one when it is created and when it is published, and refuses it (422) when:

- its body and inner templates are over 64 KB of JSON;
- it uses anything but its own inner templates, or one of these is not a `graphic_frame`, `graphic_value`, `graphic_color` or `graphic_position`;
- its structure does not fit the engine's schema (`templates/snake-engine.schema.json`, the same copy as the editor's: update both with each engine release). A parameter or an inner template use is accepted in any place, and missing keys are not looked for: only the engine can tell whether the finished graphic can be drawn;
- `parameter_info` does not match the parameters of its body.

`parameter_info` says how to show each parameter: `[{ name, label, type: "number" | "color", min?, max?, step? }]`. The default values stay in the body. It is copied on publication; a graphic that becomes an inner template of a version keeps it, with its description, in `_editor.parameters` and `_editor.description`.

A graphic cannot be edited: only its `name`, `description` and `enabled` change.

### Public templates

A public template is one frozen, published version of a user template. Its state is `available`, `disabled` (set by its creator: no new uses) or `removed` (set by the moderation script: no longer served). No response holds its body, the bodies of its inner templates (only `inner_templates: [{ template_name, kind }]`) or anything of the creator's account, except `/graphic`, for the bodies of graphics.

| Method | Path | Description |
|---|---|---|
| GET | `/public-templates` | Available ones, paginated. Query: `page`, `limit` (max 100), `creator` (start of the name), `mine=true` (with it, `disabled=true` also lists the disabled ones), `type`, `q` (name), `version`, `latest=true` |
| GET | `/public-templates/:id` | Detail with its parameters. 410 when removed |
| GET | `/public-templates/:id/graphic` | Graphic types only (400 for the others): `{ template, inner_templates, parameter_info }`, to draw it. For its creator in any state; for the others while it is available, or disabled and used in one of their adventures (else 404; 410 when removed) |
| GET | `/public-templates/:id/alternatives` | The other available versions, newest first |
| PATCH | `/public-templates/:id/state` | Creator only: `{ state: "available" \| "disabled" }` |
| GET | `/creator-profile/me` | `{ creator_name }`, null until chosen |
| POST | `/creator-profile` | `{ creator_name }`, once; unique ignoring case (409) |

The server builds the version to publish from the saved template (`templates/flatten.js`): every user template it reaches becomes an inner template of the version, and each `user_template` use an `inner_template` use with the same parameters and overrides; public references stay. The template's own inner templates keep their names and so does each template brought in; an inner template brought in that clashes becomes `<its template's name>__<its name>`, and a name that still clashes gets the suffix ` 2`, ` 3`, and so on (`test/fixtures/flatten-cases.json`, which the editor's conversion runs too). Publishing needs an enabled template, a creator name, `source_hash` equal to the saved `template_hash`, and a version (body and inner templates) whose hash differs from the last published one, so a change in a used template allows a new version. `public_name` is given on the first publication only and is unique per creator. The 409 answers the editor acts on carry a `code`: `creator_name_required`, `public_name_taken`, `dependency_disabled` (with `id` and `alternatives`).

A configuration or a user template body refers to a public template with `{ "public_template": "<id>" }`, with the same options as `user_template`. Expanding turns it, and those it depends on, into `__pt_<id>`. A save is refused for a disabled one newly added to a section, and for a removed or unknown one newly added anywhere.

`routes/route.rest` has sample requests for the VS Code REST Client. Put a valid access token in its `@token` variable.

## Tests

```
npm test        # node --test; uses an in-memory MongoDB (downloaded on first run)
```

`node scripts/check-expansion-with-engine.mjs <path to snake-engine.js>` checks by hand that an engine build resolves an expanded configuration.

## Scripts (one-off, back up first)

```
node scripts/rename-campaigns-collection.js                          # collection campaigns -> adventures
node scripts/reassign-adventure-owner.js <old-sub> <new-sub> [--dry-run]
node scripts/add-sample-graphic-templates.js <sub> [--dry-run]       # one graphic template of each type
```

Moderation, run against an environment's `DATABASE_URL`; this is the only way to set or undo `removed`:

```
node scripts/set-public-template-state.js <public template id> <removed|disabled|available> [--dry-run]
```

## Deployment

The API ships as the container image built from `Dockerfile`. Run the collection rename before deploying a version that uses the `Adventure` model.
