# Spec Delta

## MODIFIED Requirements

### Requirement: Themed home page
The home page SHALL use the "Snake vs. Blight" theme: a light green-to-lilac gradient background with decorations (apples, sparkles and "blight" creatures), the "Snake vs. Blight" logo with the tagline "Play Snake adventures, or design your own maps in the editor." and chunky game-style buttons. The background MUST be made without image files.

#### Scenario: Accessible decorations
- **WHEN** a screen reader goes through the home page
- **THEN** it announces the title, tagline, cards and buttons, but not the decorations or illustrations

#### Scenario: Images only for final art
- **WHEN** the home page loads
- **THEN** the only images downloaded are the logo, the card illustrations, the apple and the "blight" creature, and the generic list thumbnails, all from the same origin, plus the preview images of the published adventures, which the API gives, and avatars; none for the background, sparkles or blocks

### Requirement: Published list cards
Each published adventure SHALL be shown in a card with a map thumbnail, the name, the description (or "No description" if it has none) and the "PLAY" button. The thumbnail SHALL be the preview image of the adventure or, without one or if it cannot be loaded, one of several generic board images (from the same origin), taking turns. The card frame SHALL alternate between green and lilac from one card to the next.

#### Scenario: Adventure without a description
- **WHEN** a published adventure has no description
- **THEN** its card shows "No description"

#### Scenario: Generic thumbnail
- **WHEN** the list shows adventures without a preview image
- **THEN** each of their cards has a generic board thumbnail and its frame alternates between green and lilac

#### Scenario: Preview image
- **WHEN** the list shows an adventure with a preview image
- **THEN** its card shows that image, whole
