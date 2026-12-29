# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Number inputs for amounts and indexes`
- TO: `### Requirement: Number inputs for amounts`

## MODIFIED Requirements

### Requirement: Difficulty level apart
The difficulty level SHALL stay with the main fields of a global section, the last of them: after the snake size and beside the board dimensions. The two global indexes are optional settings of "Automatic Map Generation", and each replaces only its part of what the level gives.

#### Scenario: Level and indexes
- **WHEN** a global section is opened
- **THEN** the difficulty level is outside "Automatic Map Generation" and both indexes are inside it

### Requirement: Index sliders
The base difficulty index SHALL be a slider from 0 to 2500 and the increase per level one from 0 to 600, each marked, as "Level 1" to "Level 3" (only the number on narrow screens) and explained by a line above, where its value is that of difficulty level 1, 2 or 3 (0, 1000 and 2000; 300, 400 and 500). A map's difficulty index SHALL be a slider from 0 to 10000, without marks. A larger saved value MUST stretch its slider and be kept.

#### Scenario: Larger saved value
- **GIVEN** a saved base difficulty index of 4000
- **WHEN** the section is opened
- **THEN** the slider reaches 4000 and shows it

#### Scenario: Map's index
- **WHEN** the author turns on the difficulty index of a map
- **THEN** a slider from 0 to 10000 appears, starting at 1000

### Requirement: Number inputs for amounts
The minimum of fruits (1 to 20) and of normal and random enemies (0 to 15) SHALL be edited with number inputs that accept only whole numbers in range. A value out of range MUST be marked next to its field.

#### Scenario: Out of range
- **WHEN** the author types 25 in the minimum of fruits
- **THEN** the field shows that the maximum is 20
