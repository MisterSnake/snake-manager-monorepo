# item-conditions Specification

## Purpose

Lets an author build, without writing JSON, the boolean condition that decides when a fruit-list item appears, using every operator and numeric expression the engine supports.

## Requirements

### Requirement: Condition tree
An item SHALL offer a condition built as a tree whose nodes are: always, never, a variable that is true, "is true" or "is not true" of another condition, all of (`and`), any of (`or`), in order (`secuency`), all numbers equal (`compare_equal`), and a number within a range (`verify_range`).

#### Scenario: Key and not hurt
- **WHEN** the author builds "all of: map `keys` between 3 and no maximum; is not true: life `hurt`"
- **THEN** the saved item's `conditions` is `{and: [{verify_range: {value: {map_condition_name: 'keys'}, min: 3}}, {is_not_true: {life_condition_name: 'hurt'}}]}`

### Requirement: Editing nodes
The author SHALL be able to add a child to `and`, `or`, `secuency` and `compare_equal` nodes, remove any node, reorder children, and replace a node with another type while keeping its children where the new type accepts them.

#### Scenario: Turning all-of into any-of
- **WHEN** an `and` node with two children is replaced with `or`
- **THEN** the `or` node holds the same two children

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

### Requirement: Readable summary
Every condition SHALL be shown, when collapsed, as a one-line summary in plain words.

#### Scenario: Collapsed condition
- **WHEN** the condition from "Key and not hurt" is collapsed
- **THEN** it reads like "map keys ≥ 3 and not life hurt"

### Requirement: Unknown parts are kept
A node holding keys the editor does not model SHALL keep them on save, and a node the editor cannot read SHALL be kept unchanged and shown as raw JSON.

#### Scenario: Unreadable node
- **WHEN** a loaded condition contains a node with an unknown operator
- **THEN** that node is shown as raw JSON and saved unchanged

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
