# Spec Delta

## MODIFIED Requirements

### Requirement: My Templates list
The nav bar SHALL offer a My Templates entry for signed-in users. It opens the list of the user's templates, showing for each its name, type, whether it is enabled, its modification date and, for a graphic, a small preview, with a Create Template button. The list SHALL be ordered by name, ignoring case, and the user can order it by modification date instead, newest or oldest first, and show only one type. Disabled templates SHALL be hidden until the user unchecks Hide disabled.

#### Scenario: Opening My Templates
- **WHEN** a signed-in user with three templates, one disabled, opens My Templates
- **THEN** Hide disabled is checked and the two enabled ones are listed

#### Scenario: Showing the disabled ones
- **WHEN** that user unchecks Hide disabled
- **THEN** the three are listed and the disabled one is marked as disabled

#### Scenario: Order of the list
- **WHEN** the user opens the list, and then orders it by date, newest first
- **THEN** it is ordered by name at first, and then by modification date with the latest on top

#### Scenario: Filtering by type
- **WHEN** the user chooses the type Wall graphic
- **THEN** only the wall graphics are listed, in the chosen order

#### Scenario: Preview of a graphic
- **WHEN** the list has a Fruit template and an item graphic
- **THEN** the row of the graphic shows it drawn, and the other row shows no preview

## ADDED Requirements

### Requirement: Badge of new templates
The My Templates entry of the nav bar SHALL show how many user templates were created since the user last opened the list, however they were created, and no badge when there are none. Opening the list, from any device, clears it.

#### Scenario: Saved from Unused graphics
- **WHEN** the user saves a snake's head and body from Unused graphics
- **THEN** the badge of My Templates shows 2, and it disappears when they open My Templates

#### Scenario: Converted from a map
- **WHEN** the user converts a map template into a user template
- **THEN** the badge of My Templates grows by 1

#### Scenario: Edited template
- **WHEN** the user edits a template they already had
- **THEN** the badge does not change
