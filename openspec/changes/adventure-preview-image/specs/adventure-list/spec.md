# Spec Delta

## ADDED Requirements

### Requirement: Picture of each adventure
Each adventure in the editor's adventure list SHALL show its preview image, whether it is published or a draft. Without one, or if it cannot be loaded, it MUST show a generic board.

#### Scenario: Draft with an image
- **WHEN** the list shows a draft whose author accepted an image
- **THEN** its row shows that image

#### Scenario: Without an image
- **WHEN** the list shows an adventure without an image
- **THEN** its row shows a generic board
