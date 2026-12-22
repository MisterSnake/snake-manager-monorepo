# Spec Delta

## MODIFIED Requirements

### Requirement: Numeric expressions
Wherever a number is compared, the author SHALL be able to use a number, a variable, or any calculation of `engine-variables-editing` (sum, product, negative and the operations of engine 1.6.0), nested freely. `verify_range` SHALL accept one value or a list of values and needs at least one bound.

#### Scenario: Sum of two variables
- **WHEN** the author checks that map `red` plus map `blue` is at least 5
- **THEN** the saved node is `{verify_range: {value: {add: [{map_condition_name: 'red'}, {map_condition_name: 'blue'}]}, min: 5}}`

#### Scenario: Range without bounds
- **WHEN** a range node has neither minimum nor maximum
- **THEN** the editor marks it as invalid and does not save the condition

#### Scenario: Bound with a new operation
- **WHEN** the author checks that the score is at least the smallest of 100 and "Map level × 30"
- **THEN** the saved node is `{verify_range: {value: "{{current_player_score}}", min: {lowest: [100, {multiply: ["{{map_current_level}}", 30]}]}}}`
