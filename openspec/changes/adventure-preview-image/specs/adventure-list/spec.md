# Spec Delta

## ADDED Requirements

### Requirement: Picture of each adventure
Each adventure in the editor's adventure list SHALL show its cover, the first of its preview images, whether it is published or a draft. Without one, or if it cannot be loaded, it MUST show a generic board.

#### Scenario: Draft with an image
- **WHEN** the list shows a draft whose author accepted an image
- **THEN** its row shows that image

#### Scenario: Without an image
- **WHEN** the list shows an adventure without an image
- **THEN** its row shows a generic board

#### Scenario: Opening the details
- **WHEN** the author clicks an adventure with images
- **THEN** the details below its row show all of them at their size, with the description
