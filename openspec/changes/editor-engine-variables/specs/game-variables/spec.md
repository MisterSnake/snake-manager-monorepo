# Spec Delta

## ADDED Requirements

### Requirement: Engine variables in actions
The number an action sets, adds, subtracts or multiplies by SHALL accept an engine variable of the game or the map, or a calculation. The score and the other values that change during play MUST NOT be offered. The variable an action changes this way counts as a number in the variable registry.

#### Scenario: Add the level
- **WHEN** the author creates an action that adds "Map level + 1" to the map variable `keys`
- **THEN** it is saved as `{map_condition_name: 'keys', set_value: {add_to_value: {add: ["{{map_current_level}}", 1]}}}`

#### Scenario: Set a calculation
- **WHEN** the author creates an action that sets the map variable `keys` to "Map level + 1"
- **THEN** it is saved as `{map_condition_name: 'keys', set_value: {add: ["{{map_current_level}}", 1]}}`

#### Scenario: Previous operation name
- **GIVEN** an action loaded with `set_value: {add: 5}`
- **WHEN** the author changes the 5 to "Map level + 5"
- **THEN** it is saved with `set_value: {add_to_value: {add: ["{{map_current_level}}", 5]}}`
