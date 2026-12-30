# Spec Delta

## ADDED Requirements

### Requirement: Formulas in the parameters of a chosen graphic
Each colour parameter of a chosen graphic SHALL take a formula, saved with that use only.

#### Scenario: Custom walls that vary
- **WHEN** the author chooses a wall graphic for all the walls and sets its colour to the one generated for the cell, with the hue turned 40 degrees
- **THEN** in a map test each wall has its own shade of the turned colour

#### Scenario: One graphic in two maps
- **WHEN** the general section uses a graphic with the map's colour darkened, and two maps have different base colours
- **THEN** each map draws it in its own dark colour

### Requirement: Generated colour on the board
The board SHALL draw a wall graphic that uses the generated colour with the map's colour, without its variation, as it draws the game's walls.

#### Scenario: Board of a green map
- **WHEN** the walls use the generated colour in a green map
- **THEN** every wall of the board shows the same green
