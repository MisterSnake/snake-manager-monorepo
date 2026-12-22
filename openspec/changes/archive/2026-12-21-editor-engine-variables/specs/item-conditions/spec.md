# Spec Delta

## ADDED Requirements

### Requirement: Engine variables in conditions
Wherever a condition takes a number, the author SHALL be able to choose any numeric engine variable, including the score, the lives, the remaining fruits and the snake's current length, which are offered only in conditions. "On mobile" MUST also be offered as a yes/no condition.

#### Scenario: Item at a score
- **WHEN** the author builds "Score between 100 and no maximum"
- **THEN** the saved node is `{verify_range: {value: "{{current_player_score}}", min: 100}}`, and collapsed it reads "Score ≥ 100"

#### Scenario: Only on mobile
- **WHEN** the author chooses "On mobile" as an item's condition
- **THEN** the item is saved with `conditions: "{{game_is_mobile}}"`

### Requirement: Calculated limits of a range
The minimum and maximum of a range SHALL accept the same numeric expressions as its value.

#### Scenario: Half of the fruits left
- **WHEN** the author builds "Remaining fruits, at most Fruits required × 0.5"
- **THEN** the saved node is `{verify_range: {value: "{{current_remaining_fruits}}", max: {multiply: ["{{map_required_fruits}}", 0.5]}}}`
