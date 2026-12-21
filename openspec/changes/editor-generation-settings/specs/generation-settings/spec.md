# Spec Delta

## Purpose

Lets an author tune how the game generates and colours the maps, for the whole adventure or for one map, without writing JSON and without having to set anything.

## ADDED Requirements

### Requirement: Settings by scope
Global and map sections SHALL offer the starting amounts, the estimated difficulty percentages, the appearance percentages, the base colour and the colour variation. `base_difficulty_index` and `difficulty_increase_per_level_index` MUST be offered only in global sections, and `difficulty_index` only in map sections.

#### Scenario: One map's own budget
- **WHEN** the author sets the difficulty index to 5000 in a map's general section
- **THEN** that section is saved with `difficulty_index: 5000`

#### Scenario: Global only
- **WHEN** the author opens a map's parameters
- **THEN** there is no base difficulty index or increase per level

### Requirement: Optional settings
Every setting SHALL be off until the author turns it on, showing that the game decides the value. A setting that is off MUST be absent from the saved configuration, and turning one on MUST start at its suggested value.

#### Scenario: Untouched
- **WHEN** the author saves a section without turning any setting on
- **THEN** none of these keys is in the saved section

#### Scenario: Turned off again
- **WHEN** a map was loaded with `minimum_wall_percentage: 20` and the author turns it off and saves
- **THEN** the saved section has no `minimum_wall_percentage`

### Requirement: Sliders for percentages and colour variation
Every percentage and the colour variation SHALL be edited with a slider that shows its current value, percentages with the `%` sign, and that cannot leave the setting's range: 0 to 60 for the minimum of walls, 50 to 200 for the estimated difficulties, 0 to 200 for the appearance percentages and 0 to 255 for the colour variation.

#### Scenario: Wall cost
- **WHEN** the author turns on the estimated difficulty of walls and moves its slider to 150
- **THEN** the editor shows "150 %" and the section is saved with `wall_estimated_difficulty: 150`

#### Scenario: Keyboard
- **WHEN** a slider has the focus and the author presses the right arrow
- **THEN** its value goes up by 1

### Requirement: Number inputs for amounts and indexes
The minimum of fruits (1 to 20), of normal and random enemies (0 to 15) and the difficulty indexes (from 0) SHALL be edited with number inputs that accept only whole numbers in range. A value out of range MUST be marked next to its field.

#### Scenario: Out of range
- **WHEN** the author types 25 in the minimum of fruits
- **THEN** the field shows that the maximum is 20

### Requirement: Base colour
The base colour SHALL be edited with a colour picker and saved as `{red, green, blue}` with whole numbers from 0 to 255.

#### Scenario: Picking a colour
- **WHEN** the author picks `#8040C0`
- **THEN** the section is saved with `base_color: {red: 128, green: 64, blue: 192}`

#### Scenario: Missing channel
- **WHEN** a section was loaded with `base_color: {red: 200}`
- **THEN** the picker shows `#C80000`

### Requirement: Appearance percentages in effect
The editor SHALL warn when the four appearance percentages in effect for a map on a device add up to 0, naming the map and the device. Each percentage is taken from the first section that sets it, in the game's order, and counts as 100 when none does. The warning MUST NOT block saving.

#### Scenario: All at zero in one section
- **WHEN** the author moves the four sliders of a map's section to 0
- **THEN** the warning appears before saving and disappears when one goes above 0

#### Scenario: Zero across sections
- **GIVEN** walls and normal enemies at 0 in the global general section
- **WHEN** a map sets random enemies and fruits to 0
- **THEN** the warning names that map, and maps that set none of them have no warning
