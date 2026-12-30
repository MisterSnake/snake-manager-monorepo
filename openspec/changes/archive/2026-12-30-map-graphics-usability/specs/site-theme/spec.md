## MODIFIED Requirements

### Requirement: Illustrated menus
Each menu of the adventure editor SHALL show an illustration or icon of its subject beside its title, also while folded or not defined. So SHALL each group of Map graphics: Elements, Walls, Effects, and Colors and styles, with a header that stands out from the rows inside it. The device tabs MUST show the device they are for.

#### Scenario: Folded menu
- **WHEN** the author looks at the folded Events menu
- **THEN** its header shows its illustration, its title and its summary

#### Scenario: Device tabs
- **WHEN** the author looks at a map's tabs
- **THEN** General, Desktop and Mobile each show their own device illustration

#### Scenario: Menu without its own picture
- **WHEN** the author looks at JSON result, which has no picture of its own
- **THEN** its header shows an icon

#### Scenario: Groups of Map graphics
- **WHEN** the author opens Map graphics
- **THEN** each of its four groups shows a picture, its title and its summary, also while folded

## ADDED Requirements

### Requirement: Icons of the graphic buttons
The buttons that choose, change and adjust a graphic SHALL each have an icon of what they do beside their text, and Adjust MUST stand out from the disabled and secondary buttons.

#### Scenario: Row of a graphic
- **WHEN** the author looks at a graphic with parameters
- **THEN** Change shows an exchange icon, and Adjust shows sliders on a solid night blue button

### Requirement: One spelling
The texts of the site SHALL use American spelling: "color", not "colour".

#### Scenario: Map graphics
- **WHEN** the author opens Map graphics and its settings
- **THEN** every text, tooltip and accessible name says "color"
