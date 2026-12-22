# Spec Delta

## MODIFIED Requirements

### Requirement: Fields that take a number only
Maps to complete, lives, difficulty and every field of Automatic Map Generation except Difficulty increase per level MUST take a number only. A loaded value of another kind in them MUST be shown read-only and kept until the author clears it. Game speed takes a number or a calculation.

#### Scenario: Number only
- **WHEN** the author edits maps to complete, lives, difficulty or a setting of Automatic Map Generation other than Difficulty increase per level
- **THEN** no calculation is offered

#### Scenario: Loaded calculation
- **GIVEN** a section with `lives` set to a calculation
- **WHEN** the section is saved without touching it
- **THEN** the calculation is saved unchanged, and shown read-only with a "Clear" button

#### Scenario: Game speed by level
- **WHEN** the author sets the game speed to "Map level rescaled from 1–10 to 18–28"
- **THEN** the section is saved with `game_speed: {map_range: {value: "{{map_current_level}}", from: [1, 10], to: [18, 28]}}`

### Requirement: Calculations
A calculation SHALL be one of the operations engine 1.6.0 accepts: sum, product, negative, smallest of, largest of, kept between, rescaled, rounded (nearest, down, up), absolute value, remainder, power and "If". Its terms are numbers, game values or other calculations. The author MUST be able to add, remove and reorder the terms of a list, and changing the kind keeps the terms where the new kind accepts them.

#### Scenario: Last column
- **WHEN** the author builds the column of an item as the sum of "Board width" and -1
- **THEN** the item is saved with `x: {add: ["{{map_x_dimension}}", -1]}`

#### Scenario: From a number
- **WHEN** a field holds 5 and the author changes it to a sum
- **THEN** the first term of the sum is 5

#### Scenario: Incomplete
- **WHEN** a calculation has a variable that has not been chosen
- **THEN** the field is marked, and the value it had before is the one saved

#### Scenario: Kept between
- **WHEN** the author sets the fruits required to "Map level × 2, kept between 3 and 12"
- **THEN** the section is saved with `fruit_required: {clamp: {value: {multiply: ["{{map_current_level}}", 2]}, min: 3, max: 12}}`

#### Scenario: From a sum to a rounding
- **GIVEN** a field that holds the sum of "Board width" and 1
- **WHEN** the author changes it to "Rounded down"
- **THEN** the first term, "Board width", becomes the value that is rounded

#### Scenario: Smallest of one value
- **WHEN** a "Smallest of" has only one value
- **THEN** the field is marked, and the value it had before is the one saved

### Requirement: Summary of a calculation
A variable or a calculation SHALL be shown, when it is not being edited, as one line in plain words.

#### Scenario: Nested calculation
- **WHEN** a field holds `{multiply: [{add: ["{{map_current_level}}", 1]}, 2]}`
- **THEN** it reads "(Map level + 1) × 2"

#### Scenario: Kept between
- **WHEN** a field holds `{clamp: {value: {multiply: ["{{map_current_level}}", 2]}, min: 3, max: 12}}`
- **THEN** it reads "Map level × 2, between 3 and 12"

#### Scenario: If
- **WHEN** a field holds `{if: {when: "{{game_is_mobile}}", then: 28, else: 21}}`
- **THEN** it reads "If on mobile: 28, otherwise 21"

### Requirement: Calculated positions on the board
An item whose position depends only on numbers, the map's level and the board's size, through any operation except "If", SHALL be drawn at the calculated cell, rounded as the engine rounds it. Any other calculated position MUST be shown in the fruit list with a note that it is not drawn.

#### Scenario: Last column drawn
- **WHEN** an item on a 40-column board has `x: {add: ["{{map_x_dimension}}", -1]}` and `y: 3`
- **THEN** the board draws it in the last column, and draws it in the new last column when the width changes

#### Scenario: Value only known in the game
- **WHEN** an item's column is "Fruits required"
- **THEN** it is in the fruit list with the note, and not on the board

#### Scenario: Rounded down
- **WHEN** an item on a 25-column board has `x: {floor: {multiply: ["{{map_x_dimension}}", 0.5]}}`
- **THEN** the board draws it in column 12

#### Scenario: Position with If
- **WHEN** an item's column is an "If"
- **THEN** it is in the fruit list with the note, and not on the board

## ADDED Requirements

### Requirement: Conditional value
"If" SHALL hold a condition, a value for when it holds and a value for when it does not. Its condition MUST offer only always, never, "On mobile", "is not true", all of, any of, all numbers equal and a number within a range, whose numbers are numbers, the game values the field offers and calculations. Author's variables, play values and "in order" MUST NOT be offered there.

#### Scenario: Speed by device
- **WHEN** the author sets the game speed to "If on mobile: 28, otherwise 21"
- **THEN** the section is saved with `game_speed: {if: {when: "{{game_is_mobile}}", then: 28, else: 21}}`

#### Scenario: What the condition offers
- **WHEN** the author opens the condition of an "If" in the fruits required
- **THEN** "On mobile" and "Map level" are offered, and "Score", the author's variables and "in order" are not

#### Scenario: Loaded condition the game does not accept
- **GIVEN** a field that holds an "If" whose condition reads an author's variable
- **WHEN** the section is saved without touching it
- **THEN** the value is saved unchanged and shown read-only

### Requirement: Engine without the new operations
With an engine older than API 1.6.0, or unavailable, the editor SHALL keep editing and saving the new operations, and MUST show once per session that the game installed ignores them, for an adventure that uses one.

#### Scenario: Older engine
- **WHEN** the installed engine is 1.5.0 and the author opens an adventure with a "Kept between"
- **THEN** a warning appears once and the calculation is saved unchanged

#### Scenario: Only the previous operations
- **WHEN** the installed engine is 1.5.0 and the adventure uses only sums
- **THEN** no warning about the new operations appears
