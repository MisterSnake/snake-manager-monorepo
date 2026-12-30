# Spec Delta

## ADDED Requirements

### Requirement: Generated walls that follow the map
A generated wall for which the user names no colour SHALL take its main colour from the map, and MUST be able to use the colour generated for each cell so that its walls vary as the game's do.

#### Scenario: Stone wall
- **WHEN** a user asks for a stone wall without naming a colour and the model answers with `"{{cell_generated_color}}"` as the default of its main colour
- **THEN** the result is accepted, previewed and can be saved
