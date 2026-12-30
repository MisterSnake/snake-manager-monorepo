# Spec Delta

## ADDED Requirements

### Requirement: Formulas in the settings of the game's graphic
Every colour in the settings of the game's own graphic SHALL take a formula, and its preview and the board MUST follow it.

#### Scenario: Snake that contrasts
- **WHEN** the author sets the snake's head and body to the map's colour with the hue turned 180 degrees
- **THEN** in each map the snake has the colour opposite to that map's

### Requirement: Generated colour in the game's walls
The colour and the tints of the game's walls, all of them or in a zone, SHALL offer the colour generated for each cell, and choosing it as the colour MUST say that the variation is already part of it.

#### Scenario: Greyer walls
- **WHEN** the author sets all the walls to the generated colour with its saturation lowered by 40 %
- **THEN** in a map test each wall has its own shade, less vivid than the map's colour

#### Scenario: On the board
- **WHEN** the same section is seen on the board
- **THEN** every wall shows the formula applied to the map's colour, without variation
