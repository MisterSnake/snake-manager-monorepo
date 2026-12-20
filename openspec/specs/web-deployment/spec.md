# web-deployment Specification

## Purpose

Delivery of the single public site that contains the Angular editor at `/` and the game engine files under `/play/`, with correct SPA navigation and caching.

## Requirements

### Requirement: Single site with editor and engine
The deployed site SHALL serve the editor at `/` and the game engine under `/play/` from the same origin. It MUST NOT publish the game's own pages (selector and loader), which are for local development only.

#### Scenario: Game page in production
- **WHEN** `/play/` is opened
- **THEN** the site redirects to `/`

#### Scenario: Engine available
- **WHEN** `/play/engine/snake-engine.js` is requested
- **THEN** the response is `200`

### Requirement: Editor navigation fallback
Deep routes of the editor SHALL resolve to the Angular application on reload. Routes under `/play/` and static files MUST NOT fall into that fallback.

#### Scenario: Reload on a deep route
- **WHEN** `/Adventures/Edit/<id>` is reloaded
- **THEN** the editor loads on that route (not a 404)

#### Scenario: Missing game file
- **WHEN** `/play/does-not-exist.js` is requested
- **THEN** the response is `404` and not the editor's `index.html`

### Requirement: Asset caching
Assets with a hash in their name SHALL be served with long-lived caching. The engine library (`/play/engine/snake-engine.js`), whose name is stable, MUST be served with revalidation (`no-cache`).

#### Scenario: New engine version
- **WHEN** a new game release is deployed
- **THEN** the editor gets the new engine version on the next load, without clearing the cache by hand

### Requirement: Security headers
The site SHALL send basic security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy` and a `Content-Security-Policy` that allows Auth0 and the API).

#### Scenario: Headers present
- **WHEN** `/` is requested
- **THEN** the response includes `X-Content-Type-Options: nosniff` and `Content-Security-Policy`
