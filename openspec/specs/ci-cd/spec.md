# ci-cd Specification

## Purpose

Automatic validation of changes and continuous deployment of the API and the site to Azure, coordinated with the releases of the private game repository, without long-lived Azure secrets.

## Requirements

### Requirement: Pull request validation
Every pull request that touches `snake-manager/` SHALL run the editor's lint, tests and build. Every pull request that touches `snake-api/` SHALL build the API image and check that `/health` answers `200` with a test Mongo.

#### Scenario: PR with a broken test
- **WHEN** a PR introduces a failing editor test
- **THEN** the CI check is red

#### Scenario: API-only PR
- **WHEN** a PR changes only `snake-api/`
- **THEN** the API job runs and the editor job does not

### Requirement: API deployment
A push to `main` that touches `snake-api/` SHALL publish an image tagged with the commit SHA and update the Container App to that image. The workflow MUST fail if `/health` does not answer `200` after the deployment.

#### Scenario: Merge of an API change
- **WHEN** a change in `snake-api/` is merged into `main`
- **THEN** the Container App runs `ghcr.io/<owner>/snake-api:<sha>` and the smoke test passes

### Requirement: Site deployment
The site SHALL be redeployed on a push to `main` that touches `snake-manager/`, on the `game-released` event from the game repository, and on demand (optionally with a game version). If the game bundle is not available, the deployment MUST fail without modifying the published site.

#### Scenario: Game release
- **WHEN** the game repository publishes a release and sends `game-released`
- **THEN** the site is redeployed with that release under `/play/`

#### Scenario: Manual rollback
- **WHEN** the workflow is run by hand with the `game_tag` of an earlier release
- **THEN** the site ends up with that version of the game

#### Scenario: Missing release
- **WHEN** `game_tag` does not exist
- **THEN** the workflow fails and the published site does not change

### Requirement: Credentials
Access to Azure SHALL use OIDC federation, without client secrets. Workflows that use secrets MUST run only on `main` or by hand, never on PRs from forks.

#### Scenario: PR from a fork
- **WHEN** someone opens a PR from a fork
- **THEN** only the validation runs, with no access to secrets or deployment
