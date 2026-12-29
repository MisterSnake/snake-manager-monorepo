## ADDED Requirements

### Requirement: Action bar of a section
Each section of the adventure editor SHALL have one action bar that stays in view at the bottom of the editor while any part of the section is on screen. In a map's General, Desktop and Mobile tabs it MUST always be shown, with Test, Cancel and Save Changes. In a global section it MUST hold only Cancel and Save Changes, and be shown only while there is something to save.

#### Scenario: Long section
- **WHEN** the author edits a field at the top of a map's section that is taller than the screen
- **THEN** Cancel and Save Changes can be clicked without scrolling

#### Scenario: Nothing to save in a global section
- **WHEN** the author opens a global section without editing anything
- **THEN** no action bar is shown

### Requirement: Availability of Save and Cancel
Cancel and Save Changes SHALL be disabled while there is nothing to save or a save is in progress, and Save Changes also while the section has invalid values.

#### Scenario: Nothing to save in a map
- **WHEN** the author opens a map's Desktop Config tab without editing anything
- **THEN** the bar is shown with Cancel and Save Changes disabled

#### Scenario: Invalid value
- **WHEN** the author types a value the section does not accept
- **THEN** Cancel is enabled and Save Changes is disabled

### Requirement: Temporary menus above the action bar
While the action bar is shown, a menu kept at the bottom of the view (marking a wall zone, picking a template's parameter) SHALL be placed above it, and neither may cover the other at any screen width. Without a bar, the menu MUST stay at the bottom.

#### Scenario: Marking a zone in a map
- **WHEN** the author marks a wall zone in a map's section
- **THEN** the marking menu is shown right above the action bar, and the buttons of both can be clicked

#### Scenario: Bar on two lines
- **WHEN** the action bar wraps onto two lines on a phone while a parameter is being picked
- **THEN** the picking menu is above both lines

#### Scenario: No bar
- **WHEN** the author picks a parameter on the page of a user template
- **THEN** the picking menu is at the bottom of the view

### Requirement: What counts as unsaved
A section SHALL have unsaved changes from the author's first edit of it, of any kind, until it is saved or cancelled. Entering and leaving a field without changing it MUST NOT count. Each section MUST keep its own state while another tab is shown.

#### Scenario: Leaving a field unchanged
- **WHEN** the author enters a field and leaves it without changing it
- **THEN** the section has no unsaved changes

#### Scenario: Edit on the board
- **WHEN** the author draws a wall on the board
- **THEN** the section has unsaved changes

#### Scenario: Another tab
- **WHEN** the author edits General Device Config and opens Desktop Config
- **THEN** General Device Config still has its unsaved changes and Desktop Config has none

### Requirement: Failed saves
Changes SHALL remain unsaved until the server confirms them. After a failed save, Save Changes MUST be available to try again, and Cancel MUST return the editor to the adventure as last saved.

#### Scenario: Trying again
- **GIVEN** saving a section failed
- **WHEN** the author clicks Save Changes again and the server accepts it
- **THEN** the changes are stored and the adventure has no unsaved changes

#### Scenario: Cancelling after a failure
- **GIVEN** saving a section failed
- **WHEN** the author clicks Cancel
- **THEN** the section shows the values as last saved

### Requirement: Confirmation before discarding changes
An action that would discard unsaved changes of the selected map by choosing or creating another map SHALL ask first, naming the sections, with "Discard changes" and "Keep editing". Keep editing, or closing the dialog, MUST leave the editor as it was. The dialog for deleting a map MUST name the sections whose unsaved changes will be lost. A Cancel that would also discard another section's changes MUST ask in the same way. Unsaved changes of the global sections MUST be kept when the map changes.

#### Scenario: Keep editing
- **GIVEN** the selected map has unsaved changes in Mobile Config
- **WHEN** the author chooses another map and then "Keep editing"
- **THEN** the same map stays selected with its changes

#### Scenario: Discarding
- **GIVEN** the selected map has unsaved changes in Mobile Config
- **WHEN** the author chooses another map and then "Discard changes"
- **THEN** the other map is shown without unsaved changes, and the first one is as last saved

#### Scenario: Nothing to discard
- **WHEN** the author chooses another map and the selected one has no unsaved changes
- **THEN** the other map is shown without a question

#### Scenario: Deleting a map
- **GIVEN** the selected map has unsaved changes
- **WHEN** the author clicks the delete button of any map
- **THEN** the delete dialog says which sections' changes will be lost

#### Scenario: Only global changes
- **GIVEN** only a global section has unsaved changes
- **WHEN** the author chooses another map
- **THEN** no question is asked and the global section keeps its changes
