# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Only one setting takes a calculation
Every setting of "Automatic Map Generation" MUST take a number only, except the increase per level, which also takes a calculation (see `engine-variables-editing`). A calculation or a variable already saved in another setting MUST be kept unchanged and shown read-only, with a "Clear" button.

#### Scenario: Increase per level
- **WHEN** the author opens the increase per level
- **THEN** it offers a number or a calculation, and no other setting of the card does

#### Scenario: Loaded calculation in another setting
- **GIVEN** a section with `base_difficulty_index` set to a calculation
- **WHEN** the section is saved without touching it
- **THEN** the calculation is saved unchanged
