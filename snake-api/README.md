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
| POST | `/user-templates` | Create: `{ name, template_type, template, description? }`. Types: `fruit_item`, `fail_strategy_list` |
| POST | `/user-templates/batch` | Create several, all or none: `{ templates: [{ key, name, template_type, template }] }`. Bodies refer to each other by `key`; returns `{ ids: { key: id } }` |
| PATCH | `/user-templates/:id` | Applies `name`, `description`, `enabled`, `template`. The type cannot change |
| GET | `/user-templates/:id/versions` | Its published versions, newest first |
| POST | `/user-templates/:id/publish` | Publish a new version: `{ body, source_hash, public_name? }` (see below) |
| POST | `/user-templates/:id/publish-check` | `{ body }` → `{ published }`: whether that body is what was published last |

Names are unique per user, ignoring case (409). A configuration or a template body refers to a user template with `{ "user_template": "<id>" }`, or `{ "user_template": { "template_name": "<id>", ...parameters } }`. Expanding turns each into a local template named `__ut_<id>`; the `__ut_` and `__pt_` prefixes are reserved. A save is refused (422) for an unknown reference, a cycle, or a disabled template added to a section (`general_configurations`, or a map by its `_editor.id`) that did not already use it. The server writes each section's `template_dependency_list`.

### Public templates

A public template is one frozen, published version of a user template. Its state is `available`, `disabled` (set by its creator: no new uses) or `removed` (set by the moderation script: no longer served). No response holds its body or anything of the creator's account.

| Method | Path | Description |
|---|---|---|
| GET | `/public-templates` | Available ones, paginated. Query: `page`, `limit` (max 100), `creator` (start of the name), `mine=true` (with it, `disabled=true` also lists the disabled ones), `type`, `q` (name), `version`, `latest=true` |
| GET | `/public-templates/:id` | Detail with its parameters. 410 when removed |
| GET | `/public-templates/:id/alternatives` | The other available versions, newest first |
| PATCH | `/public-templates/:id/state` | Creator only: `{ state: "available" \| "disabled" }` |
| GET | `/creator-profile/me` | `{ creator_name }`, null until chosen |
| POST | `/creator-profile` | `{ creator_name }`, once; unique ignoring case (409) |

Publishing needs an enabled template, a creator name, `source_hash` equal to the saved `template_hash`, and a `body` with no `user_template` reference that differs from the last published one. `public_name` is given on the first publication only and is unique per creator. The 409 answers the editor acts on carry a `code`: `creator_name_required`, `public_name_taken`, `dependency_disabled` (with `id` and `alternatives`).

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
```

Moderation, run against an environment's `DATABASE_URL`; this is the only way to set or undo `removed`:

```
node scripts/set-public-template-state.js <public template id> <removed|disabled|available> [--dry-run]
```

## Deployment

The API ships as the container image built from `Dockerfile`. Run the collection rename before deploying a version that uses the `Adventure` model.
