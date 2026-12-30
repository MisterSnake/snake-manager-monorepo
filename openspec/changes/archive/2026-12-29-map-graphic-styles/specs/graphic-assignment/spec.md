# Spec Delta

## MODIFIED Requirements

### Requirement: Walls on the board
The board SHALL draw each wall with a still picture of the graphic it has in the game: that of the last zone over it that has one, else the default for walls, else the game's own in the map's colour and with the styles in effect. It MUST follow unsaved edits of the graphics, zones and styles. A wall whose graphic cannot be drawn stays grey.

#### Scenario: Walls without a graphic
- **WHEN** no section chooses a graphic for the walls
- **THEN** the walls of the board look like the game's own

#### Scenario: Walls with graphics
- **WHEN** a zone gives column 0 the graphic "Ice" and the author chooses "Lava" for the walls
- **THEN** at once the walls of column 0 look like "Ice" and the rest like "Lava"

#### Scenario: Walls with a style
- **WHEN** the author changes the bevel proportion of the walls to 45
- **THEN** at once the default walls of the board have it
