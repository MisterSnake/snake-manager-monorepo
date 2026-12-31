# Proposal

## Why

The cards of the adventure lists show one of four generic boards that say nothing about the adventure. A picture of a real map tells players what they will find before they press PLAY.

## What Changes

- In the Description panel of the adventure editor, the author generates up to 5 preview images: each one is a picture of the map they choose, or of the first one if they choose none. It is drawn in the panel, without opening a game or a dialog, and stored only when accepted. The first image is the cover.
- **BREAKING** (for the API's callers): publishing a draft needs a preview image. The adventures already published stay published without one.
- When what an image shows has changed since it was generated, the panel says so. It never blocks.
- The published list and the author's list show the cover; without one, the generic boards of today. Clicking an adventure shows all its images at their size, 800 x 500, and only then asks the API for the others.
- The API stores, serves and deletes the images. No new Azure resource, setting or secret.

## Capabilities

### New Capabilities

- `adventure-preview-image`: generating, accepting, storing, reading, renewing, ordering and deleting the images of an adventure, and needing one to publish.

### Modified Capabilities

- `landing-auth`: the cards of the published list show the adventure's cover, and so the home page downloads them; a click on a card opens a dialog with all the images.
- `adventure-list`: each row shows the adventure's cover, and its details show all the images.
- `engine-integration`: an engine that cannot draw maps.

## Impact

- Engine 1.11.0 (`dibujarMapa`), from the private repo's change `engine-map-preview`.
- `snake-api`: a new collection and routes, a new field in `adventures` and in its lists, and the rule in `PATCH /adventures/:id`.
- `snake-manager`: `adventure-preview` (the Description panel), `map-thumbnail`, both lists, a new `adventure-images`, `AdventureService`, `EngineLoaderService` and the copies of the engine's contract.
- `infra/`, workflows and `staticwebapp.config.json`: no change.
