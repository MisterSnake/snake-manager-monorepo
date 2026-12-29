# Spec Delta

## ADDED Requirements

### Requirement: Board definition stands out
In a map section, Board definition SHALL be the most prominent menu: the only one with the thick golden frame, a larger title and a large illustration. The illustration MUST NOT take width from the board while it is edited.

#### Scenario: Board defined
- **WHEN** the author opens a map section whose board is defined
- **THEN** Board definition shows its large illustration in the header, and the tools and the board use the menu's full width below it

#### Scenario: Board not defined
- **WHEN** the author opens a map's Mobile tab and its board is not defined
- **THEN** Board definition shows a lower header with the same frame, a smaller illustration, its switch and "Not defined"

#### Scenario: Other menus
- **WHEN** the author looks at the other menus of the section
- **THEN** none has the golden frame or a picture as large as the board's
