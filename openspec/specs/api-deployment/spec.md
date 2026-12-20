# api-deployment Specification

## Purpose

How snake-api behaves so it can run in a container behind a managed platform: health check, configurable CORS and configuration through environment variables.

## Requirements

### Requirement: Unauthenticated health check
The API SHALL expose `GET /health` without authentication, answering `200` with a JSON body that includes the state of the database connection, and MUST NOT expose adventure data or secrets.

#### Scenario: API running
- **WHEN** `GET /health` is called without an `Authorization` header
- **THEN** the response is `200` with a JSON body such as `{ "status": "ok", "db": "connected" }`

#### Scenario: Adventure routes stay protected
- **WHEN** `GET /adventures` is called without a token
- **THEN** the response is still a `401` in JSON

### Requirement: Configurable CORS
The API SHALL accept cross-origin requests only from the `CORS_ORIGINS` list (comma-separated) when that variable is set, and SHALL accept any origin when it is not.

#### Scenario: Allowed origin
- **WHEN** `CORS_ORIGINS=https://site.example` and a request arrives with `Origin: https://site.example`
- **THEN** the response includes `Access-Control-Allow-Origin: https://site.example`

#### Scenario: Disallowed origin
- **WHEN** `CORS_ORIGINS=https://site.example` and a request arrives with `Origin: https://other.example`
- **THEN** the response does not include `Access-Control-Allow-Origin`

#### Scenario: Not configured
- **WHEN** `CORS_ORIGINS` is not set
- **THEN** the API accepts any origin

### Requirement: Container image
The API SHALL be distributed as a container image that listens on `$PORT` (3000 by default), runs without root privileges and is configured only through environment variables (`DATABASE_URL`, `OAUTH_DOMAIN`, `OAUTH_AUDIENCE`, `OAUTH_ALLOWED_CLIENTS`, `CORS_ORIGINS`).

#### Scenario: Container start
- **WHEN** the image runs with `DATABASE_URL` pointing to a reachable Mongo and the Auth0 variables
- **THEN** the log shows `Connected to database` and `Server Started on port 3000`, and `GET /health` answers `200`

#### Scenario: No secrets in the image
- **WHEN** the image layers are inspected
- **THEN** they contain no `.env` files and no development `node_modules`
