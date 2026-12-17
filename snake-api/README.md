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

All `/adventures` routes need `Authorization: Bearer <Auth0 access token>`; no token or a bad one returns a JSON 401.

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

The API ships as the container image built from `Dockerfile`. Run the collection rename before deploying a version that uses the `Adventure` model.
