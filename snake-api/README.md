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
```

For production use the production database and `OAUTH_AUDIENCE=https://snake-test-api-endpoint`.

## Run

```
npm run dev     # nodemon, restarts on changes
npm start       # node app.js
```

Expect `Connnected to database` and `Server Started on port 3000`. If MongoDB isn't reachable, the process exits with "Database connection error".

## Endpoints

All routes need `Authorization: Bearer <Auth0 access token>`; no token or a bad one returns a JSON 401.

| Method | Path | Description |
|---|---|---|
| GET | `/adventures/mine` | The caller's adventures (published and drafts), plain array |
| GET | `/adventures` | Published adventures, paginated. Query: `page`, `limit` (max 100), `q`, `from`, `to`, `sort` (`date`\|`name`), `order`. Returns `{ items, page, limit, total, totalPages }` |
| GET | `/adventures/:id` | One adventure. Drafts and `userId` are visible only to the owner |
| POST | `/adventures` | Create (`{ name }`) |
| PATCH | `/adventures/:id` | Owner only. Applies `name`, `description`, `configuration`, `ready` |
| DELETE | `/adventures/:id` | Owner only |

`routes/route.rest` has sample requests for the VS Code REST Client. Put a valid access token in its `@token` variable.

## Scripts (one-off, back up first)

```
node scripts/rename-campaigns-collection.js                          # collection campaigns -> adventures
node scripts/reassign-adventure-owner.js <old-sub> <new-sub> [--dry-run]
```

## Deployment

`.deployment` sets `SCM_DO_BUILD_DURING_DEPLOYMENT=true` (Azure App Service). Run the collection rename before deploying a version that uses the `Adventure` model.
