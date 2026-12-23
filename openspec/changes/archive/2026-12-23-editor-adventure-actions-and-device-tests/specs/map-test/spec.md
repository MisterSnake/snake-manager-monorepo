# Spec Delta

## ADDED Requirements

### Requirement: Test button on each device tab
The map editor's General Device Config, Desktop Config and Mobile Config tabs SHALL each show a Test button at their top that tests the selected map. It MUST NOT be offered while that map is being created, or while maps are being deleted or reordered. Leaving the test MUST return to the same tab.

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
