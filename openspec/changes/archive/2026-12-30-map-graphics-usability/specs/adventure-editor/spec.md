## MODIFIED Requirements

### Requirement: Board definition stands out
In a map section, Board definition and Map graphics SHALL be the most prominent menus: the only ones with the thick golden frame, a larger title and a large illustration. The illustration MUST NOT take width from the board while it is edited.

#### Scenario: Board defined
- **WHEN** the author opens a map section whose board is defined
- **THEN** Board definition shows its large illustration in the header, the tools use the menu's full width below it, and the fruit list goes beside the board only when that does not narrow the board

#### Scenario: Board not defined
- **WHEN** the author opens a map's Mobile tab and its board is not defined
- **THEN** Board definition shows a lower header with the same frame, a smaller illustration, its switch and "Not defined", and a click anywhere on that header turns it on

#### Scenario: Other menus
- **WHEN** the author looks at the menus of the section other than Board definition and Map graphics
- **THEN** none has the golden frame or a picture as large as theirs

## ADDED Requirements

### Requirement: Map graphics stands out
In global and map sections, Map graphics SHALL have the frame, the title size and the large illustration of Board definition, and take the whole line, also while it is folded.

#### Scenario: Folded in a map section
- **WHEN** the author opens a map section
- **THEN** Map graphics is folded, with the golden frame, its illustration, its title and its summary, and a click on its header opens it

#### Scenario: Global section
- **WHEN** the author opens a global section, which has no Board definition
- **THEN** Map graphics is its only menu with the golden frame
