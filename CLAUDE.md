# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Trabajo en curso (leer primero)

**Newest change: `openspec/changes/editor-play-and-map-test/`** (Play in the adventure list, single-map test, keeping unknown configuration keys). Branch `features/editor-map-list-new-functionalities`. Follow its `checklist.md` (it spans the private game repo) and continue with `/opsx apply editor-play-and-map-test`.

Hay un change activo de OpenSpec: **`openspec/changes/integrate-deployment-cicd/`** (landing autenticada, despliegue en Azure con SWA Free + Container Apps, ejecución local y CI/CD con GitHub Actions). Rama: `features/monorepo-deployment`.

- El orden de trabajo entre este repo y el repo privado del juego está en `openspec/changes/integrate-deployment-cicd/checklist.md`. Empezar por la primera casilla sin marcar. **La etapa A (migración del juego a ES modules + Vite) va primero** y vive en `../snake-game/Hipersnake 19/openspec/changes/migrate-esm-vite/`.
- Para continuar en este repo: `/opsx apply integrate-deployment-cicd`. El diseño está en `design.md` y los requisitos en `specs/`.
- Marcar `- [x]` en `tasks.md` y en `checklist.md` apenas se complete y verifique cada tarea. Las tareas `[usuario]` las hace el usuario: dar los comandos y esperar su confirmación.
- Este repo es público: no copiar aquí código ni detalles internos del juego.

## Repository layout

Two independent npm projects with no shared root `package.json`. Run commands from inside each folder.

- `snake-api/`: Express + Mongoose REST API that stores snake-game "adventures" in MongoDB.
- `snake-manager/`: Angular 22 SPA, the editor where users build and configure adventures (maps, walls, enemies, fruits, snake parameters) that the snake game consumes.

## Commands

### snake-manager (Angular 22, TypeScript 6; requires Node >= 22)
```
npm install
npm start                 # ng serve → http://localhost:4200
npm run build             # ng build; production is the default configuration (swaps in environment.prod.ts)
npm run lint              # ESLint via angular-eslint (eslint.config.js)
npm test                  # Vitest via the Angular unit-test builder
npx ng test --include src/app/components/walls/walls.component.spec.ts   # a single spec
```
Component specs share their TestBed setup from `src/testing/test-setup.ts` (common imports, HTTP testing, router, a stub `AuthService`, `NO_ERRORS_SCHEMA`). Specs only check that each component creates with minimal inputs.

`tsconfig.json` has `"strict": true` plus Angular `strictTemplates`. A value that can be missing is typed `T | null` and checked; don't use blanket `!` or `$any()`. The adventure JSON is open-ended on purpose, because the game supports more than the editor models: `loadConfiguration(configurationObject: unknown)` reads only the keys it knows, through the guards in `src/app/utils.ts` (`asRecord`, `num`, `str`, `bool`, `isSet`), and the `getSnakeParams()` builders use `JsonObject`. `models/globalAdventure.spec.ts` snapshots a load-then-save round trip. ESLint reports every rule as an error, including `no-explicit-any`. Imports such as `src/app/...` resolve through a `paths` mapping.

CI is GitHub Actions (`.github/workflows/ci.yml`): lint, tests and build for the editor; image build and `/health` check for the API.

### snake-api (Node/Express 5, Mongoose 9; requires Node >= 22)
```
npm install
npm start                 # node app.js; listens on $PORT, or 3000 if unset
npm run dev               # nodemon app.js
```
There is no test suite. `routes/route.rest` has sample requests for the VS Code REST Client.

It needs a `snake-api/.env` file (gitignored) containing:
- `DATABASE_URL`: the MongoDB connection string
- `OAUTH_DOMAIN`: the Auth0 domain
- `OAUTH_AUDIENCE`: the Auth0 API audience

`Dockerfile` builds the deployable image, and `docker compose up -d --build` (root `docker-compose.yml`) runs it with a local MongoDB. `GET /health` is unauthenticated; `CORS_ORIGINS` (comma-separated, unset means any origin) restricts CORS.

## Architecture

### One origin (editor and game)
The editor is served at `/` and the game under `/play/`, so they share the Auth0 session. In production `scripts/assemble-site.sh` puts the Angular build at the root and the game's build under `/play/`, without the game's own pages: only the engine is published and `/play/` redirects to `/`. `snake-manager/staticwebapp.config.json` holds the redirects, the SPA fallback (which excludes `/play/*`), cache and security headers; a new external host the app calls must be added to its `connect-src`. Locally `npm start` proxies `/play` to the game's dev server on `:5173` (`src/proxy.conf.json`).

The home page (`components/home/`) shows only the Google sign-in when logged out; logged in it offers a random adventure, the editor and the published list (`components/published-list/`). The site is branded "Snake vs. Blight": theme tokens (`--sb-*`) and the chunky `.sb-btn` button live in `styles.css`, the headline font is self-hosted (`@fontsource/lilita-one`, since the CSP only allows `font-src 'self'`), and the home and list texts are in English. Final art lives in `src/assets/` as WebP sized to its display (never the source files): the logo (`title.webp` on the home page, `title-small.webp` in the nav bar, both shown by `brand-logo` with `alt="Snake vs. Blight"`) and the two feature cards' illustrations (`serpent-random-adventure.webp`, `editor-grid.webp`), which share one structure whose colours come from `--fc-*` variables. The decorations come from `sb-sprites`, a hidden SVG sprite of `sb-*` symbols placed once on the home page and reused through `<use>`: `sb-apple` and `sb-blob` wrap final art (`apple.webp`, `blight.webp`), while `sb-sparkle` and `sb-block` (tinted with `currentColor`) are drawn in SVG. The background is CSS and inline SVG with no image files. The remaining stand-in is `map-thumbnail` (one of four generic board pictures, `placeholder-map1..4.webp`, because the published list carries no `configuration`; it will draw the real map through the engine's `crearPreview` once that exists). The home page paints its gradient on its own `:host`, so editor pages keep their white background; `.app-content` in `styles.css` gives them their top spacing. The nav bar (`components/nav-bar/`) is the same on every page.

### Deployment
The site goes to Azure Static Web Apps and the API to Azure Container Apps, defined in `infra/main.bicep` (one-time steps in `infra/README.md`). GitHub Actions in `.github/workflows/`: `ci.yml`, `deploy-api.yml` and `deploy-web.yml`; see "Deploy" in `README.md`.

### Auth flow (Auth0, spans both projects)
- Frontend: uses the official `@auth0/auth0-angular` SDK, configured with `provideAuth0` in `app.config.ts`. `services/auth.service.ts` is a thin facade (`login`, which goes straight to Google, plus `logout`, `isAuthenticated$`, `user$`). The SDK's `authGuardFn` protects the `Adventures` routes. The SDK's functional `authHttpInterceptorFn` (registered with `withInterceptors`) attaches `Authorization: Bearer <token>` to requests under `environment.baseUrl` when the user is logged in (`allowAnonymous: true`, so logged-out calls still go through).
- Backend: in `routes/adventures.js`, every route sits behind `requireUser` (`checkJwt`, express-jwt + JWKS, then `checkClient`). There are no anonymous reads. `checkClient` optionally restricts the token's `azp` to `OAUTH_ALLOWED_CLIENTS` (comma-separated Auth0 client ids; unset means any client of the tenant). The decoded token is on `req.auth`, and the owner check is `adventure.userId === req.auth.sub`. `GET /adventures/mine` is the editor's list (published and drafts, plain array). `GET /adventures` lists `ready: true` adventures, paginated and filtered (`page`, `limit` max 100, `q`, `from`, `to`, `sort`, `order`), responding with `{ items, page, limit, total, totalPages }`. `GET /adventures/:id` returns drafts and `userId` only to the owner. `app.js` has a central JSON error handler. The Mongo collection is `adventures` (renamed from `campaigns`; run `node scripts/rename-campaigns-collection.js` once per environment before deploying). Users sign in with Google through Auth0 (`connection: 'google-oauth2'`), so `sub` is `google-oauth2|...`; `scripts/reassign-adventure-owner.js <old-sub> <new-sub> [--dry-run]` moves adventures from an old `auth0|...` owner.
- The game's local menu (in the private game repo, not published) signs in with the editor's Auth0 application, with its settings in the game's `config.json`.
- Auth0 domain, client id, audience and the API `baseUrl` live in `snake-manager/src/environments/environment*.ts`. Dev points to `http://localhost:3000`.

### Playing inside the editor
The start page lists the published adventures, the editor's adventure list has a Play button on each of the author's adventures (drafts too) and a Published/Draft badge, and games run on top of the app: `GamePlayerService` with `components/game-player/`. `play()` must be called straight from a click (full screen needs the gesture). Each map in the editor also has a Test button (`components/map-test-dialog/`): it plays only that map, as a chosen level, from the editor's in-memory state (`app/map-test/` builds that configuration and finds the map's global variables). The values typed for them are never stored. Leaving full screen pauses the game; navigating destroys it, because the engine owns the keyboard and uses global element ids. The game's own pages under `/play/` are only for local development (`scripts/assemble-site.sh` leaves them out). `sessionExpiredInterceptor` drops a session whose tokens are gone.

### Game engine contract
The editor can load the game engine from the same origin (`environment.engineUrl`: `/play/engine/snake-engine.js` in production, proxied to the game's dev server locally). The public API is `VERSION_API`, `montarJuego(element, configuration?, options?)` (returns `pausar()` and `destruir()`; one game at a time; the options used are `mapa`, `singleMap`, `globalVariables` and `alTerminar`; map tests need engine 1.2.0 or later, and `GamePlayerService` warns instead of starting them on an older one) and `crearPreview(canvas, definition, options?)` (not implemented yet: it throws). Use it only through `EngineLoaderService` (`app/engine/engine-loader.service.ts`), which imports it once on first use, rejects a different major version and shows a warning on failure. `app/engine/snake-engine.d.ts` is a copy of the types published with the game's release. When the engine's major `VERSION_API` changes, copy the new `.d.ts` there, update `ENGINE_API_MAJOR` and adapt the callers. Never wrap engine objects in signals: its animation loop must not drive change detection.

### Adventure data model
- The Mongo document (`snake-api/models/adventure.js`) has metadata (`name`, `description`, `date`, `ready`, `userId`) plus a schemaless `configuration` object. All game configuration goes into `configuration`.
- PATCH only applies `name`, `description`, `configuration` and `ready`. Any other field is silently dropped.

### Frontend configuration models (`snake-manager/src/app/models/`)
The editor turns the `configuration` JSON into a tree of model classes that implement `ISnakeParams` (`interfaces/snakeParams.ts`):
- `loadConfiguration(obj)` loads the class from the game's JSON format (snake_case keys such as `general_configurations`, `custom_maps`).
- `getSnakeParams()` writes it back to that JSON. It leaves out unset or null sections, so the saved JSON stays minimal.
- Keys the editor does not model are never dropped: each model keeps them in `extra` (`unknownKeys` in `utils.ts`, against the model's `OWNED_KEYS` list) and merges them back with `withUnknownKeys`, so a section holding only such keys is still saved. **A newly modelled key must be added to that list**, or clearing it in the editor brings the old value back. Editors change a loaded model object in place (or copy its `extra`) instead of replacing it with a new one.

The root is `GlobalAdventure`. It holds the `general`/`desktop`/`mobile` `AdventureGlobalParameters` and a list of `GlobalMap`, and each map nests map, walls, enemy, fruit and on-die parameter models. Configuration cascades: general → device-specific → per-map overrides. To add a new game parameter, extend the relevant model's `loadConfiguration`/`getSnakeParams` pair and its editor component.

### Component communication
- `services/event-bus.service.ts` is an app-wide pub/sub keyed by the `eEmitEvent` enum. Nested editor components (`edit-adventure-parameters`, `edit-map-parameters`, and others) emit `updateJson`. `EditAdventureComponent` listens for it, rebuilds the JSON through `GlobalAdventure.getSnakeParams()`, PATCHes it to the API, and then emits `saveComplete`. Subscriptions are managed with `SubSink`.
- Change detection: the app is zoneless (`provideZonelessChangeDetection()` in `app.config.ts`, no `zone.js`). A view refreshes only from a signal it reads, a template event, an input change, `markForCheck()`, or the `async` pipe, so state changed from an HTTP callback, a subject or a timer must go through a signal (or call `markForCheck()`). Components use `OnPush`, and signals (`input()`, `output()`, `viewChild()`, `signal()`, `linkedSignal()`, `computed()`) for their state. When a component edits a model object in place (the model classes are mutable), publish a new array/value afterwards (for example `list.update(l => [...l])`) or the view will not refresh. `WallsComponent`, its `BoardGridComponent` and `FruitListComponent` deliberately stay on `ChangeDetectionStrategy.Default` because they edit shared arrays in place (see the comments on their `@Component`); under zoneless that only works while every change comes from a template event or an explicit `markForCheck()` (`WallsComponent` calls it in its event subscriptions). Pass observables to child inputs as stable fields (`subject.asObservable()` in a template creates a new one on every check).
- The board editor (`components/walls/`): `WallsComponent` only loads, saves, cancels and resizes. Each editing mode is a plain class in `tools/` (`WallsTool`, `SnakeTool`, `EnemyTool`, `FruitTool`) that edits one shared `BoardState` (`board/board-state.ts`: the `display` grid of `eCell` values, the `marks` grid of `eMark` previews, and the wrap-around helpers). `BoardGridComponent` only draws the board. `walls.component.behavior.spec.ts` drives the editor through the DOM only, so it must keep passing through any refactor.
- `services/option-button.service.ts` maps the `eSelectButton` enum to Bootstrap button classes and labels used by `drop-down-button`.
- The app is fully standalone: `main.ts` calls `bootstrapApplication(AppComponent, appConfig)`, providers live in `app/app.config.ts`, routes in `app/app.routes.ts`, and every component, directive and pipe lists its own `imports`. There are no NgModules. UI uses Bootstrap 5 (`setTheme('bs5')` in `AppComponent`), ngx-bootstrap (accordion, dropdown, modal), ngx-toastr and ngx-drag-drop.
