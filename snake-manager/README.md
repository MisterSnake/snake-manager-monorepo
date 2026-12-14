# snake-manager

Angular 22 editor where users build and configure adventures (maps, walls, enemies, fruits, snake parameters) for the Snake game. Requires Node >= 22.

## Setup and run

```
npm install
npm start          # http://localhost:4200
```

The editor needs the API running (`../snake-api`, http://localhost:3000 in dev) and signs users in with Google through Auth0. See the root `README.md` for the one-time Auth0 setup and for running everything together.

Environment settings (API `baseUrl`, Auth0 domain, client id and audience) are in `src/environments/environment.ts` (dev) and `environment.prod.ts` (production build).

## Other commands

```
npm run build      # production build into dist/ (swaps in environment.prod.ts)
npm run lint       # ESLint
npm test           # Vitest
npx ng test --include src/app/components/walls/walls.component.spec.ts   # one spec
```

`CLAUDE.md` at the repo root describes the architecture.
