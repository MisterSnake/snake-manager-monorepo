# Proposal

## Why

The cards of the adventure lists show one of four generic boards that say nothing about the adventure. A picture of a real map tells players what they will find before they press PLAY.

## What Changes

- In the Description panel of the adventure editor, the author generates a preview image: a picture of the map they choose, or of the first one if they choose none. It is drawn in the panel, without opening a game or a dialog, and stored only when accepted.
- **BREAKING** (for the API's callers): publishing a draft needs a preview image. The adventures already published stay published without one.
- When what the image shows has changed since it was generated, the panel says so. It never blocks.
- The published list and the author's list show the image; without one, the generic boards of today.
- The API stores, serves and deletes the images. No new Azure resource, setting or secret.

## Capabilities

### New Capabilities

- `adventure-preview-image`: generating, accepting, storing, reading and renewing the image of an adventure, and needing one to publish.

### Modified Capabilities

- `landing-auth`: the cards of the published list show the adventure's image, and so the home page downloads them.
- `adventure-list`: each row shows the adventure's image.
- `engine-integration`: an engine that cannot draw maps.

## Impact

- Engine 1.11.0 (`dibujarMapa`), from the private repo's change `engine-map-preview`.
- `snake-api`: a new collection and route, a new field in `adventures` and in its lists, and the rule in `PATCH /adventures/:id`.
- `snake-manager`: `adventure-preview` (the Description panel), `map-thumbnail`, both lists, `AdventureService`, `EngineLoaderService` and the copies of the engine's contract.
- `infra/`, workflows and `staticwebapp.config.json`: no change.
