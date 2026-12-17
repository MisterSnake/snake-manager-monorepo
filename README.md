# Snake Manager monorepo

Tools for building, serving and playing adventures for the Snake game.

**Live site:** https://calm-tree-081080e0f.4.azurestaticapps.net (sign in with Google)

**API health check:** https://snake-api.lemonplant-04a02f29.eastus.azurecontainerapps.io/health (the first answer after a while can be slow)

| Folder | What it is | Runs on (local) |
|---|---|---|
| `snake-api/` | Express + Mongoose REST API that stores adventures in MongoDB | http://localhost:3000 |
| `snake-manager/` | Angular app: home page, game player and adventure editor | http://localhost:4200 |
| `../snake-game/Hipersnake 19/` | The game (separate private repo, cloned next to this one) | http://localhost:4200/play/ |

Requires Node >= 22 and Docker. The projects are independent: run each command from inside its folder.

## One origin

The editor and the game share one origin, locally and in production: the editor is at `/` and the game under `/play/`. In production only the game engine is published (`/play/engine/snake-engine.js`); the editor plays the games itself and `/play/` redirects to `/`. Locally the editor's dev server proxies `/play` to the game's dev server (`snake-manager/src/proxy.conf.json`), which also serves the game's own menu.

## Authentication

Everyone signs in with **Google through Auth0**, once: the editor and the game use the same Auth0 application and share the session. Every `/adventures` route needs a valid token; there are no anonymous reads.

### One-time Auth0 setup (https://manage.auth0.com, tenant `dev-a7qrfvf5`)

In the editor's **development** application (production is covered in `infra/README.md`):
1. **Connections** tab: enable `google-oauth2`, and disable `Username-Password-Authentication`.
2. **Settings** tab: add these to **Allowed Callback URLs**, **Allowed Logout URLs** and **Allowed Web Origins**:
   `http://localhost:4200, http://localhost:4200/play/, http://localhost:4280, http://localhost:4280/play/`
   (also `http://localhost:5173/play/` to run the game without the editor).
3. **Settings** tab: turn on **Refresh Token Rotation**.
4. **API Access** tab: the API `https://snake-development-api-endpoint` must show user access granted. In that API's settings, turn on **Allow Offline Access**; without it no refresh token is issued.

Client IDs are not secret. They live in `snake-manager/src/environments/environment*.ts` and, for the game's menu, in `snake-game/Hipersnake 19/public/config.json`.

## Run everything locally

1. **Backend** (MongoDB + API). Create `snake-api/.env` first (see `snake-api/README.md`), then from the repository root:
   ```
   docker compose up -d --build
   curl http://localhost:3000/health      # {"status":"ok","db":"connected"}
   ```
   Set `API_PORT` or `MONGO_PORT` if 3000 or 27017 are taken. `docker compose down` stops it; the data stays in a volume.
2. **Game**, in its own terminal:
   ```
   cd "../snake-game/Hipersnake 19"
   npm install
   npm run dev
   ```
3. **Editor**, in another terminal:
   ```
   cd snake-manager
   npm install
   npm start
   ```

Open http://localhost:4200 and sign in with Google. The home page lists the published adventures and plays them; "Ir al editor" opens your own.

Without the game running the editor still works, except for playing.

### As in production

Builds both projects and serves the assembled site with the Static Web Apps emulator, which applies `snake-manager/staticwebapp.config.json` (redirects, fallback, headers, cache). From the repository root, in a POSIX shell (Git Bash on Windows):

```
(cd "../snake-game/Hipersnake 19" && npm run build)
(cd snake-manager && npm run build)
scripts/assemble-site.sh snake-manager/dist/snake-manager/browser "../snake-game/Hipersnake 19/dist" site
npx @azure/static-web-apps-cli start site      # http://localhost:4280
```

The production build of the editor uses `environment.prod.ts`: the production API and Auth0 application. Use this mode to check routing, headers and caching. Signing in and playing here only works if `http://localhost:4280` is allowed by that Auth0 application and by the API's CORS.

## Deploy

| Piece | Where |
|---|---|
| Site (editor at `/`, engine under `/play/`) | Azure Static Web Apps, Free plan |
| API | Azure Container Apps, consumption plan, scales to zero (the first request after a while is slow) |
| Database | Azure DocumentDB (MongoDB compatible), free tier |
| API image | GitHub Container Registry (public) |

The one-time setup (Azure, database, Auth0, GitHub secrets) is in [`infra/README.md`](infra/README.md). Two of the GitHub tokens expire and must be renewed: see [Token expiration](infra/README.md#token-expiration). After that GitHub Actions does the rest:

| Workflow | Runs on | Does |
|---|---|---|
| `ci.yml` | pull requests and pushes to `main` | Lint, tests and build of the editor; builds the API image and checks `/health` |
| `deploy-api.yml` | pushes to `main` that touch `snake-api/`, or by hand | Publishes the image tagged with the commit, updates the Container App and checks `/health` |
| `deploy-web.yml` | pushes to `main` that touch `snake-manager/`, a game release, or by hand | Builds the editor, adds the game release under `/play/` and uploads the site |

A release of the game repo sends `game-released` to this one, which redeploys the site with that release.

### Rollback

- **Site, older game:** run `deploy-web` by hand with `game_tag` set to an earlier release.
- **Site, older editor:** revert the commit on `main`.
- **API:**
  ```
  az containerapp update -g <resource group> -n snake-api --image ghcr.io/mistersnake/snake-api:<earlier commit sha>
  ```

## Upgrading an existing database (campaigns → adventures, new owners)

Only needed if you have data from before the rename and the Google login. Back up first (`mongodump`).
```
cd snake-api
node scripts/rename-campaigns-collection.js
node scripts/reassign-adventure-owner.js <old-sub> <new-sub> --dry-run
```
Run the rename once per environment before deploying the new API. A Google login has a different user id (`sub`, e.g. `google-oauth2|123`) from the old `auth0|...` users, so reassign each owner's adventures after they sign in once. Find the new `sub` in the Auth0 dashboard under User Management → Users. Drop `--dry-run` to apply.

## More

- `CLAUDE.md`: architecture notes (auth flow, data model, editor models, component communication).
- `REVIEW-STATUS.md`: code review status and pending items.
