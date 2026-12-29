# Spec Delta

## MODIFIED Requirements

### Requirement: Snake size
Global and map sections SHALL offer `snake.size`, the snake's starting length, a whole number from 1 to 10. A larger saved size MUST be kept until changed. While a snake is drawn on a map section's board, or on the board of the map's general section it falls back to, the engine starts the snake as drawn: the size MUST be shown read-only as the drawn length, and a saved size MUST be kept unchanged with the drawn head and tail.

#### Scenario: Size next to a drawn snake
- **WHEN** a map's general section has size 6 saved and a snake 4 cells long is drawn on its board
- **THEN** the size field shows 4 read-only, and the saved `snake` still holds `size: 6` and the drawn `head` and `tail`

#### Scenario: Snake removed from the board
- **WHEN** the author removes the drawn snake
- **THEN** the size field can be set again

#### Scenario: Larger saved size
- **WHEN** a section with size 25 saved is opened
- **THEN** the slider shows 25, and saving without changing it keeps 25

### Requirement: Order of the section editor
The section editor SHALL show its blocks in this order: map profile (maps only), the section's warnings, board definition (map sections only), the main fields, board dimensions (global sections only, beside the main fields), fruits required, simultaneous fruits, item limit, enemies, map graphics, "When the player loses a life", "Automatic Map Generation", "When an item cannot be placed", events, and the templates defined in the section. Map graphics MUST have a titled group of its own.

#### Scenario: Groups
- **WHEN** the author opens a section
- **THEN** its groups are "Game and snake", "Fruit and enemies", "Look" with only Map graphics, and "Rules and events"

#### Scenario: Order in a global section
- **WHEN** the author opens a global section
- **THEN** board dimensions come with the main fields, before the fruits required, and "When an item cannot be placed" comes right before events

#### Scenario: Order in a map section
- **WHEN** the author opens a map section
- **THEN** the board definition comes before the main fields, and map graphics come right after the enemies
