# Snake Manager monorepo

Tools for building and serving adventures for the Snake game.

| Folder | What it is | Runs on |
|---|---|---|
| `snake-api/` | Express + Mongoose REST API that stores adventures in MongoDB | http://localhost:3000 |
| `snake-manager/` | Angular editor where users build adventures | http://localhost:4200 |
| `../snake-game/Hipersnake 19/` | The game and its adventure selector (separate repo/folder) | http://localhost:8080 |

Requires Node >= 22 and a MongoDB. The projects are independent: run each command from inside its folder.

## Authentication

Everyone signs in with **Google through Auth0**. The editor and the game selector are two separate Auth0 "Single Page Applications", and the API accepts tokens from either. Every `/adventures` route needs a valid token; there are no anonymous reads.

### One-time Auth0 setup (https://manage.auth0.com, tenant `dev-a7qrfvf5`)

For **each** application (the editor's and the game selector's):
1. **Connections** tab: enable `google-oauth2`, and disable `Username-Password-Authentication`.
2. **Settings** tab: set **Allowed Callback URLs**, **Allowed Logout URLs** and **Allowed Web Origins** to where the app is served:
   - editor: `http://localhost:4200` (plus the production URL)
   - game selector: `http://localhost:8080/HiperSnakeSelector.html` (plus the production URL)
3. **API Access** tab: the API (`https://snake-development-api-endpoint` for local, `https://snake-test-api-endpoint` for production) must show user access granted.

Client IDs are not secret. They live in:
- editor: `snake-manager/src/environments/environment*.ts` (`oauth_client_id`)
- game: `MenuGame.config` in `snake-game/Hipersnake 19/HSStartSelector.js` (`clientId`)

The game's page must be served over HTTP (`localhost` is fine). Auth0 login does not work from a `file://` URL.

## Run everything locally

Use three terminals, after the one-time setup above.

1. **MongoDB** on `localhost:27017`. If you don't have one installed:
   ```
   docker run -d --name snake-mongo -p 27017:27017 mongo
   ```
   (`docker start snake-mongo` the next time.)
2. **API** (see `snake-api/README.md` for the `.env` file):
   ```
   cd snake-api
   npm install
   npm run dev
   ```
   Expect `Connnected to database` and `Server Started on port 3000`.
3. **Editor**:
   ```
   cd snake-manager
   npm install
   npm start
   ```
   Open http://localhost:4200 and use **Log in with Google**.
4. **Game selector**:
   ```
   cd "../snake-game/Hipersnake 19"
   npx http-server -p 8080 -c-1
   ```
   Open http://localhost:8080/HiperSnakeSelector.html and use **Sign in with Google**.
   Start the server from inside `Hipersnake 19`, or the page returns 404.

Stop each one with `Ctrl + C`.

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
