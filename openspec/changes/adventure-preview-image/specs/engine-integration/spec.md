# Spec Delta

## ADDED Requirements

### Requirement: Engine without pictures of maps
With an engine older than 1.11.0, or none, the editor SHALL disable generating a preview image and say why. Everything else MUST keep working, including showing the stored images and publishing an adventure that already has one.

#### Scenario: Older engine
- **WHEN** the site has engine 1.10.0 and the author opens the Description panel of a draft without an image
- **THEN** "Generate image" is disabled, with a message saying that the installed game cannot draw it

#### Scenario: Image already stored
- **WHEN** the engine cannot be loaded and the draft has an image
- **THEN** the image is shown and the adventure can be published
