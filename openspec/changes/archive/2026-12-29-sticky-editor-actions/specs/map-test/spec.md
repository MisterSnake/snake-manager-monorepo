## ADDED Requirements

### Requirement: Test only without unsaved changes
Every Test button SHALL be disabled while any section of the adventure, global or of a map, has unsaved changes, while a save is in progress, and after a failed save. The editor MUST then show the reason as text and, for unsaved changes, name the sections that have them. Test MUST be available again once everything is saved or cancelled.

#### Scenario: Changes in another tab
- **GIVEN** the author edited General Device Config without saving
- **WHEN** the author opens Mobile Config
- **THEN** Test is disabled and the text names General Device Config

#### Scenario: Changes in a global section
- **GIVEN** a global section has unsaved changes
- **WHEN** the author looks at the map list
- **THEN** each map's Test is disabled and one text names that section

#### Scenario: After saving
- **WHEN** the author saves the only section with changes and the server confirms it
- **THEN** Test is available

#### Scenario: Save failed
- **WHEN** the server refuses the save
- **THEN** Test stays disabled

#### Scenario: Field left unchanged
- **WHEN** the author enters a field and leaves it without changing it
- **THEN** Test stays available

## MODIFIED Requirements

### Requirement: Inherited configuration
The test SHALL use the adventure as last saved, so the map inherits the adventure's general, desktop and mobile configuration exactly as it would in a full game.

#### Scenario: General parameter inherited
- **WHEN** the adventure's general configuration sets the lives to 2 and the tested map does not set them
- **THEN** the test starts with 2 lives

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
