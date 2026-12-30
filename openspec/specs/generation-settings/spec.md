# generation-settings Specification

## Purpose

Lets an author tune how the game generates and colours the maps, for the whole adventure or for one map, without writing JSON and without having to set anything.

## Requirements

### Requirement: Settings by scope
Global and map sections SHALL offer the starting amounts, the estimated difficulty percentages, the appearance percentages, the base colour and the colour variation. `base_difficulty_index` and `difficulty_increase_per_level_index` MUST be offered only in global sections, and `difficulty_index` only in map sections.

#### Scenario: One map's own budget
- **WHEN** the author sets the difficulty index to 5000 in a map's general section
- **THEN** that section is saved with `difficulty_index: 5000`

#### Scenario: Global only
- **WHEN** the author opens a map's parameters
- **THEN** there is no base difficulty index or increase per level

### Requirement: Generation and graphics apart
The base colour, the colour variation, the background and the styles of `map-graphic-styles`, and the graphics of `graphic-assignment` SHALL be shown in a "Map graphics" card, and the other settings in a "Automatic Map Generation" card. Each card MUST say how many of its own settings are on.

#### Scenario: Colour of one map
- **WHEN** a map was loaded with only `color_variation` and `base_color`
- **THEN** "Map graphics" shows 2 set and "Automatic Map Generation" shows none set

#### Scenario: Colour and a graphic
- **WHEN** a map sets its base colour and chooses a wall graphic
- **THEN** "Map graphics" shows 2 set

#### Scenario: Background and a style
- **WHEN** a map sets the background's colour and the softness of the spheres
- **THEN** "Map graphics" shows 2 set

### Requirement: Optional settings
Every setting SHALL be off until the author turns it on, showing that the game decides the value. A setting that is off MUST be absent from the saved configuration, and turning one on MUST start at its suggested value.

#### Scenario: Untouched
- **WHEN** the author saves a section without turning any setting on
- **THEN** none of these keys is in the saved section

#### Scenario: Turned off again
- **WHEN** a map was loaded with `minimum_wall_percentage: 20` and the author turns it off and saves
- **THEN** the saved section has no `minimum_wall_percentage`

### Requirement: Difficulty level apart
The difficulty level SHALL stay with the main fields of a global section, the last of them: after the snake size and beside the board dimensions. The two global indexes are optional settings of "Automatic Map Generation", and each replaces only its part of what the level gives.

#### Scenario: Level and indexes
- **WHEN** a global section is opened
- **THEN** the difficulty level is outside "Automatic Map Generation" and both indexes are inside it

### Requirement: Default mark
Each slider SHALL mark the game's own value, labelled "Default", wherever the game has one, and a setting turned on MUST start at it. The base difficulty index and the increase per level keep their marks for difficulty levels 1 to 3. The colour variation has no default, because the game picks it at random for each map.

#### Scenario: Default mark
- **WHEN** the author turns on the estimated difficulty of walls
- **THEN** its slider has a "Default" mark at 100 %

#### Scenario: Values
- **WHEN** the author looks at the marks
- **THEN** they are 100 % for the estimated difficulties and the appearance percentages, 6 % for the minimum of walls, 1 for the difficulty, 3 for the snake size and 20 for the maps to complete (or the number of the adventure's maps)

#### Scenario: Lives follow the difficulty
- **GIVEN** a global section whose difficulty is set to 3
- **WHEN** the author turns on the lives
- **THEN** the slider starts at 3 and its mark is at 3

#### Scenario: Speed by device
- **WHEN** the author turns on the game speed in a mobile section
- **THEN** the slider starts at 20 and its mark is at 20

#### Scenario: No mark
- **WHEN** the author turns on the colour variation
- **THEN** its slider has no "Default" mark

### Requirement: Difficulty notice
While a global section sets the difficulty level and any "Automatic Map Generation" setting, the editor SHALL say next to the difficulty that some values related to it may have been changed. The notice MUST NOT block saving.

#### Scenario: A setting turned on
- **GIVEN** a global section with a difficulty level
- **WHEN** the author turns on a "Automatic Map Generation" setting
- **THEN** the notice appears, and it goes away when no setting is on

### Requirement: Index sliders
The base difficulty index SHALL be a slider from 0 to 2500 and the increase per level one from 0 to 600, each marked, as "Level 1" to "Level 3" (only the number on narrow screens) and explained by a line above, where its value is that of difficulty level 1, 2 or 3 (0, 1000 and 2000; 300, 400 and 500). A map's difficulty index SHALL be a slider from 0 to 10000. A larger saved value MUST stretch its slider and be kept.

#### Scenario: Larger saved value
- **GIVEN** a saved base difficulty index of 4000
- **WHEN** the section is opened
- **THEN** the slider reaches 4000 and shows it

#### Scenario: Map's index
- **WHEN** the author turns on the difficulty index of a map
- **THEN** a slider from 0 to 10000 appears

### Requirement: Indexes start at the game's values
Turning on the base difficulty index or the increase per level SHALL start it at what the game uses at the difficulty in effect: `(difficulty - 1) * 1000` and `300 + 100 * (difficulty - 1)`, with difficulty 1 when none is set.

#### Scenario: Difficulty 2
- **GIVEN** a global section with difficulty 2
- **WHEN** the author turns both on
- **THEN** they start at 1000 and 400

### Requirement: Sliders for percentages and colour variation
Every percentage and the colour variation SHALL be edited with a slider that shows its current value, percentages with the `%` sign, and that cannot leave the setting's range: 0 to 60 for the minimum of walls, 50 to 200 for the estimated difficulties, 0 to 200 for the appearance percentages and 0 to 255 for the colour variation.

#### Scenario: Wall cost
- **WHEN** the author turns on the estimated difficulty of walls and moves its slider to 150
- **THEN** the editor shows "150 %" and the section is saved with `wall_estimated_difficulty: 150`

#### Scenario: Keyboard
- **WHEN** a slider has the focus and the author presses the right arrow
- **THEN** its value goes up by 1

### Requirement: Number inputs for amounts
The minimum of fruits (1 to 20) and of normal and random enemies (0 to 15) SHALL be edited with number inputs that accept only whole numbers in range. A value out of range MUST be marked next to its field.

#### Scenario: Out of range
- **WHEN** the author types 25 in the minimum of fruits
- **THEN** the field shows that the maximum is 20

### Requirement: Base colour
The base colour SHALL be edited with a colour picker and saved as `{red, green, blue}` with whole numbers from 0 to 255. It SHALL also take the steps of a colour formula.

#### Scenario: Picking a colour
- **WHEN** the author picks `#8040C0`
- **THEN** the section is saved with `base_color: {red: 128, green: 64, blue: 192}`

#### Scenario: Missing channel
- **WHEN** a section was loaded with `base_color: {red: 200}`
- **THEN** the picker shows `#C80000`

#### Scenario: A hue per level
- **WHEN** the author adds to the base colour of the global section a step that turns the hue by "Map level times 30"
- **THEN** it is saved as `{rotate_hue: {color: {red, green, blue}, degrees: {multiply: ["{{map_current_level}}", 30]}}}`, and each map of a test has its own hue

#### Scenario: Previews of a formula
- **WHEN** the author changes the amount of a step of the base colour
- **THEN** the samples, the previews and the board of the section follow the resulting colour before it is saved

### Requirement: Appearance percentages in effect
The four appearance percentages in effect for a map on a device MUST NOT add up to 0. While an edit would leave them so, the editor SHALL warn next to them, naming the map and the device, and MUST NOT let the section be saved. A section that sets none of the four MUST NOT be blocked by zeros that were already saved. Each percentage is taken from the first section that sets it, in the game's order, and counts as 100 when none does.

#### Scenario: All at zero in one section
- **WHEN** the author moves the four sliders of a map's section to 0
- **THEN** the warning appears and the section cannot be saved until one goes above 0

#### Scenario: Zero across sections
- **GIVEN** walls and normal enemies at 0 in the global general section
- **WHEN** a map sets random enemies and fruits to 0
- **THEN** the warning names that map, maps that set none of them have no warning, and the map's section cannot be saved

### Requirement: Only one setting takes a calculation
Every setting of "Automatic Map Generation" MUST take a number only, except the increase per level, which also takes a calculation (see `engine-variables-editing`). A calculation or a variable already saved in another setting MUST be kept unchanged and shown read-only, with a "Clear" button.

#### Scenario: Increase per level
- **WHEN** the author opens the increase per level
- **THEN** it offers a number or a calculation, and no other setting of the card does

#### Scenario: Loaded calculation in another setting
- **GIVEN** a section with `base_difficulty_index` set to a calculation
- **WHEN** the section is saved without touching it
- **THEN** the calculation is saved unchanged

### Requirement: Map's default index
A map's difficulty index SHALL start at, and mark as "Default", what the game gives that map without one: the global base plus the increase per level for each map before it. When that is more than 10000 it MUST start at 10000 without a mark, and when it cannot be known (a map-section template, or a calculation without the engine) it starts at 1000 without a mark.

#### Scenario: Second map at difficulty 2
- **GIVEN** an adventure with difficulty 2 and no global indexes
- **WHEN** the author turns on the difficulty index of the second map
- **THEN** the slider starts at 1400 and its "Default" mark is at 1400

#### Scenario: Default beyond the slider
- **GIVEN** a map whose default index is 10100
- **WHEN** the author turns on its difficulty index
- **THEN** the slider starts at 10000 and has no mark
