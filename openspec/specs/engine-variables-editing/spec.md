# engine-variables-editing Specification

## Purpose

Lets an author use the game's own values ("game values"), such as the level or the board size, in calculations in the numeric fields of an adventure, without writing JSON. "Variable" means only the author's own variables.

## Requirements

### Requirement: Number or calculation
Each numeric field of sections, generation settings, items, limits, repetitions and strategies SHALL let the author choose between a number and a calculation; engine variables are terms of a calculation, never a value chosen on their own. A variable saved on its own MUST be kept until the author changes it. A field MUST start as a number, with its usual control. Walls and elements drawn on the board are not included.

#### Scenario: Variable
- **WHEN** the author sets the fruits required to the calculation "Map level + 2"
- **THEN** the section is saved with `fruit_required: {add: ["{{map_current_level}}", 2]}`, and no variable was offered outside the calculation

#### Scenario: Base colour channel
- **WHEN** the author sets the red channel of the base colour to the calculation "Chosen difficulty + 0"
- **THEN** the section is saved with `base_color: {red: {add: ["{{game_chosen_difficulty}}", 0]}, ...}` and the colour picker is not shown

#### Scenario: Setting with a slider
- **WHEN** the author changes the estimated difficulty of walls to a calculation
- **THEN** the calculation takes the place of the slider, and the slider returns when the author goes back to a number

#### Scenario: Bounds of an amount
- **WHEN** the author sets the fruits required between 5 and "Map level × 3"
- **THEN** the section is saved with `fruit_required: {min: 5, max: {multiply: ["{{map_current_level}}", 3]}}`

### Requirement: Fields that take a number only
Maps to complete, lives, game speed, difficulty and every field of Automatic Map Generation except Difficulty increase per level MUST take a number only. A loaded value of another kind in them MUST be shown read-only and kept until the author clears it.

#### Scenario: Number only
- **WHEN** the author edits maps to complete, lives, game speed, difficulty or a setting of Automatic Map Generation other than Difficulty increase per level
- **THEN** no calculation is offered

#### Scenario: Loaded calculation
- **GIVEN** a section with `lives` set to a calculation
- **WHEN** the section is saved without touching it
- **THEN** the calculation is saved unchanged, and shown read-only with a "Clear" button

### Requirement: Calculations
A calculation SHALL be a sum, a product or a negative whose terms are numbers, game values or other calculations. No other operation is offered, because the engine accepts no other. The author MUST be able to add, remove and reorder terms, and changing the kind of calculation keeps its terms where the new kind accepts them.

#### Scenario: Last column
- **WHEN** the author builds the column of an item as the sum of "Board width" and -1
- **THEN** the item is saved with `x: {add: ["{{map_x_dimension}}", -1]}`

#### Scenario: From a number
- **WHEN** a field holds 5 and the author changes it to a sum
- **THEN** the first term of the sum is 5

#### Scenario: Incomplete
- **WHEN** a calculation has a variable that has not been chosen
- **THEN** the field is marked, and the value it had before is the one saved

### Requirement: Game values offered per field
A calculation in a numeric field SHALL offer only numeric game values ("On mobile", which is yes/no, is only a condition) that the game knows when it reads the field, with a readable name, a description and their unit where they have one. A loaded game value that is not available in its field MUST be kept and marked with a warning. The editor MUST call them "game values", never "variables".

#### Scenario: Saved on its own
- **GIVEN** a field that holds `"{{map_current_level}}"` on its own
- **WHEN** the section is saved without touching it
- **THEN** the field shows "Saved game value" and the value is saved unchanged, and choosing Calculation makes it the first term

#### Scenario: Board size
- **WHEN** the author opens the variables for the board's width
- **THEN** "Map level" is offered, and "Board width", "Fruits required" and "Score" are not

#### Scenario: Item
- **WHEN** the author opens the variables for an item's score
- **THEN** "Fruits required" is offered and "Score" is not

#### Scenario: Speed
- **WHEN** the variable list shows the map's speed
- **THEN** its description says it is in milliseconds per turn, not the game speed setting

### Requirement: Negative only where it can be used
A numeric field whose value cannot be negative MUST NOT offer "Negative" as the calculation itself. It SHALL be offered only for the amounts of actions and the effects of items, which accept negative values. A "Negative" already saved in another field MUST be kept and shown until the author changes it. Inside a calculation, a term can always be a negative.

#### Scenario: Not offered
- **WHEN** the author opens the calculation kinds of the fruits required
- **THEN** the list has Number, Product and Sum

#### Scenario: Offered for an action
- **WHEN** the author opens the calculation kinds of an action's amount
- **THEN** the list also has Negative

#### Scenario: Loaded
- **GIVEN** a field that cannot be negative and holds `{minus: 5}`
- **WHEN** the section is saved without touching it
- **THEN** the value is saved unchanged and the list still shows Negative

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

### Requirement: Base colour channels
Each channel (red, green, blue) of the base colour SHALL take a number from 0 to 255 or a calculation. The colour picker MUST be offered while no channel is a calculation, and a channel set by a template MUST stay read-only.

#### Scenario: Calculated channel
- **GIVEN** a base colour with the channels 10, 20 and 30
- **WHEN** the author sets the red channel to a calculation
- **THEN** the picker is hidden, and going back to a number brings it back

#### Scenario: Loaded calculation
- **GIVEN** a section with `base_color: {red: {multiply: ["{{game_chosen_difficulty}}", 2]}, green: 20}`
- **WHEN** the section is saved without touching it
- **THEN** the base colour is saved unchanged

### Requirement: Engine without variables
With an engine older than API 1.5.0, or unavailable, the editor SHALL keep editing and saving variables and calculations, and MUST show once that the game installed does not use them.

#### Scenario: Older engine
- **WHEN** the installed engine is 1.4.0 and the author opens an adventure with a calculation
- **THEN** a warning appears once and the calculation is saved unchanged
