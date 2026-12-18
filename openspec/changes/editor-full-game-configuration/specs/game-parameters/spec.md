# Spec Delta

## Purpose

Defines which scalar game parameters the editor lets an author set, and at which scope (the adventure's global sections, a map's sections, or both), so each parameter is offered only where the engine reads it.

## ADDED Requirements

### Requirement: Lives
The adventure's global sections (general, desktop, mobile) SHALL offer `lives`, a whole number greater than 0. Map sections MUST NOT offer it, because the engine only reads it globally. When empty, `lives` MUST be absent from the saved configuration.

#### Scenario: Setting lives
- **WHEN** the author sets lives to 3 in the global general section and saves
- **THEN** `general_configurations.general.lives` is 3

#### Scenario: Not offered per map
- **WHEN** the author opens a map's parameters
- **THEN** there is no lives field

### Requirement: Snake size
Global and map sections SHALL offer `snake.size`, the snake's starting length, a whole number of at least 1. On a map with walls and a snake drawn on the board, setting it MUST keep the drawn head and tail.

#### Scenario: Size next to a drawn snake
- **WHEN** a map has a snake drawn on the board and the author sets size 6
- **THEN** the saved `snake` holds `size: 6` and the same `head` and `tail` as before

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
