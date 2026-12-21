# Spec Delta

## ADDED Requirements

### Requirement: Engine variables and calculations are kept
When a numeric field the editor models holds an engine variable (`"{{name}}"`) or a calculation (`{add: [...]}`, `{multiply: [...]}` or `{minus: value}`), the editor SHALL save it unchanged and show the field read-only with that value. It MUST NOT drop it or replace it with 0 or an empty value.

#### Scenario: Calculated coordinate
- **WHEN** an item has `x: {add: ["{{map_x_dimension}}", -1]}` and the author changes its score
- **THEN** the saved item keeps `x` unchanged, with the new score

#### Scenario: Fruits by level
- **WHEN** the global section has `fruit_required: {multiply: ["{{map_current_level}}", 3]}` and the author changes the lives
- **THEN** `fruit_required` is saved unchanged and its field shows the calculation

#### Scenario: One size of the board
- **WHEN** a map has `dimensions: {size_x: "{{map_current_level}}", size_y: 20}` and the author changes the game speed
- **THEN** `size_x` is saved unchanged, not as 0

#### Scenario: Condition on the score
- **WHEN** an item's condition compares `"{{current_player_score}}"` with a minimum of 100 and the author saves the map
- **THEN** the condition is saved unchanged
