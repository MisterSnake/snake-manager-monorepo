# Spec Delta

## ADDED Requirements

### Requirement: Starting colours of each place
A colour of a section SHALL offer as its start only what the game knows when it reads it: the base colour, fixed colours; the background, also the map's colour; the styles and the game's graphics, also the background's; and the game's walls, also the colour generated for the cell.

#### Scenario: Base colour
- **WHEN** the author opens the starting colours of the base colour
- **THEN** the map's colour is not among them

#### Scenario: Snake
- **WHEN** the author edits the colour of the snake's head
- **THEN** the map's and the background's are offered, and the one generated for the cell is not
