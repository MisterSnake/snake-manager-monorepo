# Spec Delta

## ADDED Requirements

### Requirement: Device tabs call for attention
Each time the author chooses a map in the list, the tabs of its device configurations SHALL be animated for about a second, to show where the map is edited. With reduced motion preferred they MUST only change colour.

#### Scenario: Map chosen
- **WHEN** the author clicks a map of the list
- **THEN** its three device tabs are highlighted one after the other, and go back to how they were

### Requirement: Board definition stands out
In a map section, Board definition SHALL be the most prominent menu: the only one with the thick golden frame, a larger title and a large illustration. The illustration MUST NOT take width from the board while it is edited.

#### Scenario: Board defined
- **WHEN** the author opens a map section whose board is defined
- **THEN** Board definition shows its large illustration in the header, the tools use the menu's full width below it, and the fruit list goes beside the board only when that does not narrow the board

#### Scenario: Board not defined
- **WHEN** the author opens a map's Mobile tab and its board is not defined
- **THEN** Board definition shows a lower header with the same frame, a smaller illustration, its switch and "Not defined", and a click anywhere on that header turns it on

#### Scenario: Other menus
- **WHEN** the author looks at the other menus of the section
- **THEN** none has the golden frame or a picture as large as the board's

### Requirement: Name, description and publication
The adventure editor's Description panel SHALL be the only place to change an adventure's name, description and whether it is published, and SHALL start from the values stored on the server.

#### Scenario: Changing the details in the editor
- **WHEN** the author changes only the name of a published adventure and saves it
- **THEN** the adventure stays published and the page's header shows the new name

### Requirement: Parts of the adventure
The adventure editor SHALL show its four parts (Description, Global parameters, Map editor and JSON result) as cards that say what each holds, with one part open at a time and Map editor open at first. Changing part MUST NOT lose what is not saved in another.

#### Scenario: Opening an adventure
- **WHEN** the author opens an adventure
- **THEN** its name, whether it is published and its description are in the header, and its maps are shown below the four cards

#### Scenario: Unsaved changes in another part
- **WHEN** the author changes a global parameter, opens Description and goes back to Global parameters
- **THEN** the change is still there, not saved

#### Scenario: Adventure without maps
- **WHEN** the author opens an adventure that has no maps
- **THEN** the page says so and offers to create the first one
