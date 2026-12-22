# game-parameters Specification

## Purpose

Defines which scalar game parameters the editor lets an author set, and at which scope (the adventure's global sections, a map's sections, or both), so each parameter is offered only where the engine reads it.

## Requirements

### Requirement: Lives
The adventure's global sections (general, desktop, mobile) SHALL offer `lives`, a whole number greater than 0. Map sections MUST NOT offer it, because the engine only reads it globally. When empty, `lives` MUST be absent from the saved configuration.

#### Scenario: Setting lives
- **WHEN** the author sets lives to 3 in the global general section and saves
- **THEN** `general_configurations.general.lives` is 3

#### Scenario: Not offered per map
- **WHEN** the author opens a map's parameters
- **THEN** there is no lives field

### Requirement: Snake size
Global and map sections SHALL offer `snake.size`, the snake's starting length, a whole number of at least 1. The engine ignores the size where a snake is drawn on the board, because it starts the snake as drawn: while a map section has a snake drawn on its board, or on the board of the map's general section it falls back to, the size MUST be shown read-only as the drawn length, and a size already saved there MUST be kept unchanged with the drawn head and tail.

#### Scenario: Size next to a drawn snake
- **WHEN** a map's general section has size 6 saved and a snake 4 cells long is drawn on its board
- **THEN** the size field shows 4 read-only, and the saved `snake` still holds `size: 6` and the drawn `head` and `tail`

#### Scenario: Snake removed from the board
- **WHEN** the author removes the drawn snake
- **THEN** the size field can be set again

### Requirement: Item limit
Global and map sections SHALL offer `limit_item_quantity` with the engine's forms: no limit, an automatic limit, a maximum number, and the "count by weight" option.

#### Scenario: Maximum with weight
- **WHEN** the author chooses a maximum of 12 and turns on "count by weight"
- **THEN** the saved value is `{max: 12, use_weight: true}`

#### Scenario: Automatic limit
- **WHEN** the author chooses the automatic limit without weight
- **THEN** the saved value is `true`

### Requirement: Parameters that do not need walls are offered globally
Global sections SHALL offer, as defaults for every map, the parameters that do not depend on a map's walls: `game_speed`, `dimensions`, `snake.size`, `fruit_required`, `simultaneous_fruits`, `limit_item_quantity`, enemy quantities, `default_strategy_item_fail` and the map events. Global sections MUST NOT offer walls, the snake's position, enemy positions or the fruit list.

#### Scenario: Global fruit required
- **WHEN** the author sets fruit required to 15 in the global general section
- **THEN** `general_configurations.general.fruit_required` is 15

#### Scenario: Board keys stay per map
- **WHEN** the author opens the global general section
- **THEN** there is no board, snake position, enemy position or fruit list editor

### Requirement: Game-only parameters stay global
`difficulty`, `lives` and `finish_game_when` SHALL be offered only in global sections, since the engine ignores them inside a map.

#### Scenario: Map without difficulty
- **WHEN** the author opens a map's general section
- **THEN** it offers no difficulty, lives or end-of-game field

### Requirement: Order of the section editor
The section editor SHALL show its blocks in this order: map profile (maps only), the main fields, fruits required, simultaneous fruits, item limit, enemies, board dimensions (global sections) or board definition (map sections), map graphics, "When the player loses a life", "Automatic Map Generation", "When an item cannot be placed", events, and the templates defined in the section.

#### Scenario: Order in a global section
- **WHEN** the author opens a global section
- **THEN** board dimensions come after the enemies and before map graphics, and "When an item cannot be placed" comes right before events

#### Scenario: Order in a map section
- **WHEN** the author opens a map section
- **THEN** the board definition comes after the enemies and before map graphics

### Requirement: Equal gaps
Every block of the section editor MUST be a card, with the same gap between one block and the next. Board dimensions MUST look like the cards around it.

#### Scenario: Equal gaps
- **WHEN** the author looks at the blocks of a section
- **THEN** the gap between any two consecutive blocks is the same
