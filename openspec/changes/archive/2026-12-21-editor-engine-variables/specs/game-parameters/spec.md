# Spec Delta

## ADDED Requirements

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
