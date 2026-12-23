# Spec Delta

## MODIFIED Requirements

### Requirement: Generation and graphics apart
The base colour, the colour variation and the graphics of `graphic-assignment` SHALL be shown in a "Map graphics" card, and the other settings in a "Automatic Map Generation" card. Each card MUST say how many of its own settings are on.

#### Scenario: Colour of one map
- **WHEN** a map was loaded with only `color_variation` and `base_color`
- **THEN** "Map graphics" shows 2 set and "Automatic Map Generation" shows none set

#### Scenario: Colour and a graphic
- **WHEN** a map sets its base colour and chooses a wall graphic
- **THEN** "Map graphics" shows 2 set
