# local-dev Specification

## Purpose

Runs the whole system (database, API, editor and game) on a development machine with the same single-origin topology as production.

## Requirements

### Requirement: Local backend with one command
The repository SHALL allow starting MongoDB and the API locally with a single command (`docker compose up -d`), with the API available at `http://localhost:3000`.

#### Scenario: Start the backend
- **WHEN** `docker compose up -d` is run with `snake-api/.env` present
- **THEN** `curl http://localhost:3000/health` answers `200` with `db: connected`

### Requirement: Single origin in development
The editor's dev server (`npm start`, `http://localhost:4200`) SHALL serve the game under `/play/` by forwarding to the game's dev server, with hot reload.

#### Scenario: Game through the editor
- **WHEN** the game runs with `npm run dev` and the editor with `npm start`
- **THEN** `http://localhost:4200/play/` shows the game's selector with the editor's session

### Requirement: Production-like mode locally
The repository SHALL offer a script that assembles the site from the editor and game builds, as CI does, servable with the Static Web Apps emulator.

#### Scenario: Assembled site
- **WHEN** `scripts/assemble-site.sh <editor-dist> <game-dist> site` is run and then `swa start site`
- **THEN** `http://localhost:4280/` behaves as in production and `/play/` redirects to `/`
