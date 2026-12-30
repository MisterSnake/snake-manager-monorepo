# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Inherited configuration
The test SHALL use the adventure as it is in the editor, so the map inherits the adventure's general, desktop and mobile configuration exactly as it would in a full game once saved.

#### Scenario: General parameter inherited
- **WHEN** the adventure's general configuration sets the lives to 2 and the tested map does not set them
- **THEN** the test starts with 2 lives

## REMOVED Requirements

### Requirement: Test only without unsaved changes
**Reason**: A test now includes the unsaved changes, so they no longer have to be saved first.
**Migration**: Replaced by "Unsaved changes in a test", "A test saves nothing" and "Availability of a test".
