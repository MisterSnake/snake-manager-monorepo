# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository layout

Two independent npm projects with no shared root `package.json`. Run commands from inside each folder.

- `snake-api/`: Express + Mongoose REST API that stores snake-game "campaigns" in MongoDB.
- `snake-manager/`: Angular 22 SPA, the editor where users build and configure campaigns (maps, walls, enemies, fruits, snake parameters) that the snake game consumes.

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

`tsconfig.json` has `strict: false` and `useDefineForClassFields: false`, because the 2020-era code relies on both. Many legacy ESLint rules are set to `warn` in `eslint.config.js` as known debt. Imports such as `src/app/...` resolve through a `paths` mapping.

CI (`azure-pipelines.yml`) runs on `master` with Node 22.x and only runs `npm ci` and `ng build`. It does not run tests or lint.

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

`.deployment` sets `SCM_DO_BUILD_DURING_DEPLOYMENT=true`, which points to an Azure App Service deployment.

## Architecture

### Auth flow (Auth0, spans both projects)
- Frontend: uses the official `@auth0/auth0-angular` SDK, configured with `provideAuth0` in `app.config.ts`. `services/auth.service.ts` is a thin facade (`login`, `logout`, `isAuthenticated$`, `user$`). The SDK's `authGuardFn` protects the `Adventures` routes. The SDK's `AuthHttpInterceptor` attaches `Authorization: Bearer <token>` to requests under `environment.baseUrl` when the user is logged in (`allowAnonymous: true`, so logged-out calls still go through).
- Backend: in `routes/campaigns.js`, the `checkJwt` middleware (express-jwt + JWKS) guards POST, PATCH and DELETE, and the owner check is `campaign.userId === req.auth.sub` (express-jwt 8 puts the decoded token on `req.auth`). `GET /campaigns?own=true` does not verify the token. It only decodes it with `jwt-decode` to filter by `sub`. Without `own=true` it returns only campaigns where `ready: true`. `GET /campaigns/:id` is unauthenticated.
- Auth0 domain, client id, audience and the API `baseUrl` live in `snake-manager/src/environments/environment*.ts`. Dev points to `http://localhost:3000`.

### Campaign data model
- The Mongo document (`snake-api/models/campaign.js`) has metadata (`name`, `description`, `date`, `ready`, `userId`) plus a schemaless `configuration` object. All game configuration goes into `configuration`.
- PATCH only applies `name`, `description`, `configuration` and `ready`. Any other field is silently dropped.

### Frontend configuration models (`snake-manager/src/app/models/`)
The editor turns the `configuration` JSON into a tree of model classes that implement `ISnakeParams` (`interfaces/snakeParams.ts`):
- `chargeConfiguration(obj)` loads the class from the game's JSON format (snake_case keys such as `general_configurations`, `custom_maps`).
- `getSnakeParams()` writes it back to that JSON. It leaves out unset or null sections, so the saved JSON stays minimal.

The root is `GlobalCampaign`. It holds the `general`/`desktop`/`mobile` `CampaignGlobalParameters` and a list of `GlobalMap`, and each map nests map, walls, enemy, fruit and on-die parameter models. Configuration cascades: general → device-specific → per-map overrides. To add a new game parameter, extend the relevant model's `chargeConfiguration`/`getSnakeParams` pair and its editor component.

### Component communication
- `services/event-bus.service.ts` is an app-wide pub/sub keyed by the `eEmitEvent` enum. Nested editor components (`edit-campaign-parameters`, `edit-map-parameters`, and others) emit `updateJson`. `EditCampaignComponent` listens for it, rebuilds the JSON through `GlobalCampaign.getSnakeParams()`, PATCHes it to the API, and then emits `saveComplete`. Subscriptions are managed with `SubSink`.
- `services/option-button.service.ts` maps the `eSelectButton` enum to Bootstrap button classes and labels used by `drop-down-button`.
- The app is fully standalone: `main.ts` calls `bootstrapApplication(AppComponent, appConfig)`, providers live in `app/app.config.ts`, routes in `app/app.routes.ts`, and every component, directive and pipe lists its own `imports`. There are no NgModules. UI uses Bootstrap 5 (`setTheme('bs5')` in `AppComponent`), ngx-bootstrap (accordion, dropdown, modal), ngx-toastr and ngx-drag-drop.
