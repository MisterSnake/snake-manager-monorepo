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
The test SHALL use the adventure as it is in the editor, so the map inherits the adventure's general, desktop and mobile configuration exactly as it would in a full game once saved.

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

### Requirement: Test button on each device tab
The map editor's General Device Config, Desktop Config and Mobile Config tabs SHALL each show a Test button in their action bar that tests the selected map. It MUST NOT be offered while that map is being created, or while maps are being deleted or reordered. Leaving the test MUST return to the same tab.

#### Scenario: Testing from a device tab
- **WHEN** the author has the second map selected, opens its Mobile Config tab and clicks Test
- **THEN** the test dialog opens for the second map, with the level and test-only values of any map test

#### Scenario: Back to the same tab
- **WHEN** the author closes the player of a test started from the Desktop Config tab
- **THEN** the map editor shows the Desktop Config tab of the same map

#### Scenario: Map being created
- **WHEN** a new map has not been saved yet
- **THEN** its device tabs offer no Test button

### Requirement: Device of a test
A test started from the General Device Config tab or from the map list SHALL read the configuration as the author's device does. One started from Desktop Config MUST read it as on a computer, and one from Mobile Config as on a phone or tablet, including the "On mobile" game value. The dialog's title MUST name the device.

#### Scenario: Mobile test on a computer
- **GIVEN** the adventure's mobile section sets game speed 20 and its desktop section 10
- **WHEN** the author, on a computer, tests a map from its Mobile Config tab
- **THEN** the dialog's title says the test is on mobile, and the game plays at speed 20

#### Scenario: Desktop test on a phone
- **WHEN** the author, on a phone, tests a map from its Desktop Config tab
- **THEN** the map's desktop sections apply

#### Scenario: General test
- **WHEN** the author, on a computer, tests a map from its General Device Config tab
- **THEN** the dialog's title says the test is on this device, and the desktop sections apply, as in a game on that computer

### Requirement: Controls follow the real device
Whatever device a test reads the configuration as, the game's controls SHALL be those of the author's real device: on a computer no on-screen direction buttons are shown and the keyboard steers; on a phone or tablet the on-screen buttons are shown and steer, also in a Desktop test.

#### Scenario: Mobile test on a computer
- **WHEN** the author, on a computer, starts a Mobile test
- **THEN** no on-screen direction buttons are shown and the arrow keys steer the snake

#### Scenario: Desktop test on a phone
- **WHEN** the author, on a phone, starts a Desktop test
- **THEN** the on-screen direction buttons are shown and steer the snake

### Requirement: Engine version for device tests
Desktop and Mobile tests SHALL require engine API 1.7.0 or later in the same major version. With an older engine, Accept in their dialog MUST show a warning and start no game. Tests on the author's device keep the requirement of single-map tests (1.2.0).

#### Scenario: Older engine
- **WHEN** the loaded engine reports API version 1.6.0 and the author clicks Accept in the dialog of a Mobile test
- **THEN** no game starts and a warning says the game engine cannot test a map as another device yet

#### Scenario: General test on an older engine
- **WHEN** the loaded engine reports API version 1.6.0 and the author accepts a test from the General Device Config tab
- **THEN** the test starts as before

### Requirement: Unsaved changes in a test
A map test SHALL play the tested map as it is in the editor, with the unsaved changes of every section of that map and of every global section, whatever tab it was started from. The map played MUST be the one that saving those changes would give.

#### Scenario: Change in the same tab
- **GIVEN** the saved game speed of a map is 10 and the author typed 20 without saving
- **WHEN** the author tests the map from that tab
- **THEN** the game plays at speed 20

#### Scenario: Changes in other sections
- **GIVEN** the author drew a wall in General Device Config and changed the lives in the global parameters, without saving
- **WHEN** the author tests the map from its Mobile Config tab
- **THEN** the game has the new wall and the new lives

#### Scenario: Renamed template
- **GIVEN** the author renamed a template that an item uses, without saving
- **WHEN** the author tests the map
- **THEN** the item plays with the renamed template

#### Scenario: Another map
- **GIVEN** the selected map has unsaved changes
- **WHEN** the author tests another map from the map list
- **THEN** the other map is played, without the selected map's changes

#### Scenario: New variable
- **GIVEN** the author added a condition on a new global variable `keys` without saving
- **WHEN** the author opens the test dialog
- **THEN** `keys` is among the test-only values

### Requirement: A test saves nothing
A test SHALL NOT store anything. After it, or after closing its dialog, the same sections MUST have the same unsaved changes, Save Changes MUST store what it would have stored without the test, and Cancel MUST return to the values from before the changes.

#### Scenario: Cancelling after a test
- **GIVEN** the author changed the game speed from 10 to 20 and tested the map without saving
- **WHEN** the author clicks Cancel
- **THEN** the game speed is 10

#### Scenario: Saving after a test
- **GIVEN** the author tested a map with unsaved changes in two sections
- **WHEN** the author saves one of them
- **THEN** only that section's changes are stored, and the other one is still unsaved

#### Scenario: Stored adventure
- **WHEN** the author tests a map with unsaved changes and then plays the adventure from the header
- **THEN** the adventure is played as last saved

#### Scenario: Graphic copied from the unused ones
- **GIVEN** the author copied an unused graphic to the section without saving
- **WHEN** the author tests the map and then cancels
- **THEN** the graphic is still among the unused ones

### Requirement: The dialog tells what is not saved
The test dialog SHALL say when the test includes changes that are not saved, naming the sections that have them. Without such changes it MUST NOT say anything.

#### Scenario: Two sections
- **GIVEN** General Device Config and a global section have unsaved changes
- **WHEN** the author opens the test dialog of the selected map
- **THEN** it names both

#### Scenario: Everything saved
- **WHEN** the author opens the test dialog and nothing is unsaved
- **THEN** the dialog says nothing about unsaved changes

### Requirement: Availability of a test
Test SHALL be disabled, with the reason as text, while a save is in progress. Unsaved changes and a failed save MUST NOT disable it. When a section the test includes has values that could not be saved, the dialog MUST name that section and not let the test start.

#### Scenario: Unsaved changes
- **WHEN** a section has unsaved changes with valid values
- **THEN** every Test button is enabled

#### Scenario: Saving
- **WHEN** a save has not been answered yet
- **THEN** Test is disabled and a text says the adventure is being saved

#### Scenario: Save failed
- **GIVEN** the server refused a save
- **WHEN** the author tests the map
- **THEN** the test plays the changes that could not be stored

#### Scenario: Invalid value in another tab
- **GIVEN** Desktop Config has a value the section does not accept
- **WHEN** the author clicks Test in General Device Config
- **THEN** the dialog names Desktop Config and Accept is disabled

#### Scenario: Invalid value in a map that is not tested
- **GIVEN** the selected map has a value its section does not accept
- **WHEN** the author tests another map from the map list
- **THEN** the test can start
