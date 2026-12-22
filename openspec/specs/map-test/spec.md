# map-test Specification

## Purpose

Lets an author try a single map of the adventure they are editing, with the game engine, as a chosen level and with temporary values for the global variables it uses, and come back to the map list when the test ends.

## Requirements

### Requirement: Test button on each map
Each saved map in the map editor's map list SHALL offer a Test button. It MUST NOT be offered while a map is being created, deleted or reordered.

#### Scenario: Map list at rest
- **WHEN** the map list shows three saved maps and no create, delete or reorder is in progress
- **THEN** each of the three maps offers a Test button

#### Scenario: Reordering maps
- **WHEN** the author is reordering the maps and has not saved or cancelled the new order
- **THEN** no Test button is offered

### Requirement: Test dialog
Clicking Test SHALL always open a dialog before the game starts, holding a level dropdown, a prominent Accept button, and, in smaller type, the test-only values section. Closing the dialog without Accept MUST NOT start a game.

#### Scenario: Opening the dialog
- **WHEN** the author clicks Test on a map
- **THEN** a dialog opens with the level dropdown, a large Accept button and, when the map uses global variables, the test-only values section in smaller type

#### Scenario: Cancelling
- **WHEN** the author closes the dialog without clicking Accept
- **THEN** no game starts and the map list is unchanged

### Requirement: Level selection
The level dropdown SHALL offer the levels 1 to the number of maps in the adventure, preselected with the map's position in the map list (1 = first). The test MUST play the tested map as the selected level: the level's difficulty, scoring and on-screen level number apply to it.

#### Scenario: Default level
- **WHEN** the author opens the dialog for the second of three maps
- **THEN** the dropdown offers 1, 2 and 3, with 2 selected

#### Scenario: Another level
- **WHEN** the author tests the second map as level 3
- **THEN** the game plays the second map's configuration, showing level 3 and using level 3's difficulty and scoring

### Requirement: Test-only values for global variables
The dialog SHALL list every global variable the tested map may read or set, including through the adventure's general configuration and the templates it refers to, each with an input that matches its type (number or yes/no), prefilled with the engine's initial value (0 or no). When the map uses none, the section MUST NOT appear.

#### Scenario: Map that uses variables
- **WHEN** the map's fruit conditions read a numeric global variable `keys` and an event sets a yes/no global variable `door`
- **THEN** the section shows a number input for `keys` set to 0 and a yes/no input for `door` set to no

#### Scenario: Variable used only through a template
- **WHEN** the map refers to a template whose value reads a global variable `bonus`
- **THEN** `bonus` is listed

#### Scenario: Map without variables
- **WHEN** neither the map, the general configuration nor any template it refers to uses a global variable
- **THEN** the test-only values section is not shown

### Requirement: Test-only values are ephemeral
The values entered in the test-only section SHALL apply only to the test started with them: they MUST NOT be saved, written to the adventure's configuration, or kept for the next time the dialog opens.

#### Scenario: Values are not saved
- **WHEN** the author tests a map with `keys` set to 3 and then looks at the adventure's JSON
- **THEN** the JSON contains no trace of that value

#### Scenario: Values are not remembered
- **WHEN** the author tests a map with `keys` set to 3, ends the test and clicks Test again
- **THEN** `keys` is prefilled with 0

#### Scenario: Values reach the game
- **WHEN** the author starts a test with `keys` set to 3
- **THEN** the game starts with the global variable `keys` equal to 3

### Requirement: Inherited configuration
The test SHALL use the adventure's current state in the editor, including unsaved edits, so the map inherits the adventure's general, desktop and mobile configuration exactly as it would in a full game.

#### Scenario: General parameter inherited
- **WHEN** the adventure's general configuration sets the lives to 2 and the tested map does not set them
- **THEN** the test starts with 2 lives

### Requirement: Single-map test ends the game
The test SHALL play only the tested map. Clearing it MUST end the test as a successfully completed adventure, and losing every life MUST end it as a lost game; in both cases the game shows its final message and then, instead of restarting, the player closes.

#### Scenario: Clearing the map
- **WHEN** the author clears the tested map
- **THEN** the game shows its completed-adventure message, does not continue to another map, and the player closes once the message is dismissed

#### Scenario: Losing every life
- **WHEN** the author loses every life during the test
- **THEN** the game shows its end-of-game message and the player closes once it is dismissed, without restarting

### Requirement: Returning to the map list
Leaving a test, by finishing it or by closing the player, SHALL return the author to the same map editor view and map list, without a page navigation and without changing the adventure.

#### Scenario: Closing the player mid-test
- **WHEN** the author closes the player during a test
- **THEN** the map editor is shown again with the same map list and the same selected map

### Requirement: Engine version for map tests
Map tests SHALL require an engine that supports single-map tests (engine API 1.2.0 or later in the same major version). With an older engine the Test action MUST show a warning instead of starting a game.

#### Scenario: Older engine
- **WHEN** the loaded engine reports API version 1.1.0 and the author clicks Accept in the test dialog
- **THEN** no game starts and a warning says the game engine does not support map tests yet

### Requirement: Game warnings after a test
A map test SHALL collect the warnings the engine gives about numeric values (through `alAviso`, engine 1.6.0 or later) and, when the player closes, list them once: the field in the editor's words, the map, the value written or calculated, and the value the game used or "not used". A test without warnings MUST NOT show the list.

#### Scenario: Speed out of range
- **GIVEN** the tested map sets game speed to 60
- **WHEN** the author closes the player
- **THEN** the list says that game speed on that map was 60 and the game used 43

#### Scenario: No warnings
- **WHEN** a test ends without warnings about numeric values
- **THEN** no list is shown

#### Scenario: Older engine
- **WHEN** the installed engine is 1.5.0
- **THEN** the test runs as before and no list is shown
