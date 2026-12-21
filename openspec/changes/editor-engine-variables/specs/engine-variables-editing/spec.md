# Spec Delta

## Purpose

Lets an author use the game's own values, such as the level or the board size, and calculations with them in the numeric fields of an adventure, without writing JSON.

## ADDED Requirements

### Requirement: Number, variable or calculation
Each numeric field of sections, generation settings, items, limits, repetitions and strategies SHALL let the author choose between a number, an engine variable and a calculation. A field MUST start as a number, with its usual control. Walls and elements drawn on the board are not included.

#### Scenario: Variable
- **WHEN** the author chooses the variable "Map level" as the fruits required
- **THEN** the section is saved with `fruit_required: "{{map_current_level}}"`

#### Scenario: Setting with a slider
- **WHEN** the author changes the estimated difficulty of walls to a variable
- **THEN** the variable list takes the place of the slider, and the slider returns when the author goes back to a number

#### Scenario: Bounds of an amount
- **WHEN** the author sets the fruits required between 5 and "Map level × 3"
- **THEN** the section is saved with `fruit_required: {min: 5, max: {multiply: ["{{map_current_level}}", 3]}}`

### Requirement: Calculations
A calculation SHALL be a sum, a product or a negative whose terms are numbers, engine variables or other calculations. The author MUST be able to add, remove and reorder terms, and changing the kind of calculation keeps its terms where the new kind accepts them.

#### Scenario: Last column
- **WHEN** the author builds the column of an item as the sum of "Board width" and -1
- **THEN** the item is saved with `x: {add: ["{{map_x_dimension}}", -1]}`

#### Scenario: From a number
- **WHEN** a field holds 5 and the author changes it to a sum
- **THEN** the first term of the sum is 5

#### Scenario: Incomplete
- **WHEN** a calculation has a variable that has not been chosen
- **THEN** the field is marked, and the value it had before is the one saved

### Requirement: Variables offered per field
Each field SHALL offer only the variables whose value the game knows when it reads the field, with a readable name, a description and their unit where they have one. A loaded variable that is not available in its field MUST be kept and marked with a warning.

#### Scenario: Board size
- **WHEN** the author opens the variables for the board's width
- **THEN** "Map level" is offered, and "Board width", "Fruits required" and "Score" are not

#### Scenario: Item
- **WHEN** the author opens the variables for an item's score
- **THEN** "Fruits required" is offered and "Score" is not

#### Scenario: Speed
- **WHEN** the variable list shows the map's speed
- **THEN** its description says it is in milliseconds per turn, not the game speed setting

### Requirement: Summary of a calculation
A variable or a calculation SHALL be shown, when it is not being edited, as one line in plain words.

#### Scenario: Nested calculation
- **WHEN** a field holds `{multiply: [{add: ["{{map_current_level}}", 1]}, 2]}`
- **THEN** it reads "(Map level + 1) × 2"

### Requirement: Calculated positions on the board
An item whose position depends only on numbers, the map's level and the board's size SHALL be drawn at the calculated cell. Any other calculated position MUST be shown in the fruit list with a note that it is not drawn.

#### Scenario: Last column drawn
- **WHEN** an item on a 40-column board has `x: {add: ["{{map_x_dimension}}", -1]}` and `y: 3`
- **THEN** the board draws it in the last column, and draws it in the new last column when the width changes

#### Scenario: Value only known in the game
- **WHEN** an item's column is "Fruits required"
- **THEN** it is in the fruit list with the note, and not on the board

### Requirement: Engine without variables
With an engine older than API 1.5.0, or unavailable, the editor SHALL keep editing and saving variables and calculations, and MUST show once that the game installed does not use them.

#### Scenario: Older engine
- **WHEN** the installed engine is 1.4.0 and the author opens an adventure with a calculation
- **THEN** a warning appears once and the calculation is saved unchanged
