# Spec Delta

## MODIFIED Requirements

### Requirement: Style of the default walls
Global and map sections SHALL offer the colour, the proportion, the size (0 to 100), the transparency (0 to 100) and the tints of the walls drawn with the game's graphic. A setting turned on MUST start at the value of the beveled blocks, when they have one, and the colour at the map's. Without a colour of their own the walls have the base colour; the variation applies to both.

#### Scenario: From the blocks
- **WHEN** the beveled blocks have proportion 40 and the author turns on the proportion of the walls
- **THEN** it starts at 40

#### Scenario: One colour for every wall
- **WHEN** the author wants all the walls in one exact colour
- **THEN** the colour of all the walls with a variation of 0 gives it, and the base colour does not change
