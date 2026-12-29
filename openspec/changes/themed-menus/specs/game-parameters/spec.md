# Spec Delta

## MODIFIED Requirements

### Requirement: Order of the section editor
The section editor SHALL show its blocks in this order: map profile (maps only), the section's warnings, board definition (map sections only), the main fields, fruits required, simultaneous fruits, item limit, enemies, board dimensions (global sections only), map graphics, "When the player loses a life", "Automatic Map Generation", "When an item cannot be placed", events, and the templates defined in the section.

#### Scenario: Order in a global section
- **WHEN** the author opens a global section
- **THEN** board dimensions come after the enemies and before map graphics, and "When an item cannot be placed" comes right before events

#### Scenario: Order in a map section
- **WHEN** the author opens a map section
- **THEN** the board definition comes before the main fields, and map graphics come right after the enemies
