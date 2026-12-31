# adventure-editor Specification

## Purpose

The adventure editor page's own actions, shown at the top of the page: going back to the author's adventure list and playing the adventure being edited without leaving the editor.

## Requirements

### Requirement: Back to the adventure list
The adventure editor page SHALL show a "Back to adventures" link above its header that navigates to the author's adventure list (`/Adventures`).

#### Scenario: Going back
- **WHEN** the author is editing an adventure and clicks "Back to adventures"
- **THEN** the author's adventure list is shown

### Requirement: Play the adventure from the editor
The adventure editor page SHALL show a Play button in its header that starts the adventure being edited, from its first map, in the in-app full-screen player, with the configuration stored on the server. Edits not yet saved MUST NOT be played, and the button MUST say so (for example in its tooltip).

#### Scenario: Playing a draft
- **WHEN** the author clicks Play while editing a draft adventure
- **THEN** the player opens in full screen and starts that adventure from its first map

#### Scenario: Unsaved edits
- **WHEN** the author has changed a section without saving it and clicks Play
- **THEN** the game plays the adventure as last saved

#### Scenario: Engine or adventure cannot be loaded
- **WHEN** the engine or the adventure's configuration fails to load after Play
- **THEN** the player closes, a warning is shown, and the editor stays as it was

### Requirement: Returning to the editor after playing
Leaving a game started from the editor page SHALL return the author to the same editor view (same open panels, selected map and tab) without a page navigation. With an engine older than 1.12.0, whose messages do not offer to leave, the player's exit button MUST say it returns to the editor, and when the adventure is cleared its button MUST say "Return to editor".

#### Scenario: Closing the game
- **WHEN** the author closes the player of a game started from the editor page
- **THEN** the editor is shown again as it was, and with an engine older than 1.12.0 the button they used read "Exit to editor"

#### Scenario: Adventure cleared
- **WHEN** the author completes the last map of the adventure played from the editor page, with an engine older than 1.12.0
- **THEN** a "Return to editor" button appears, and clicking it closes the game and shows the editor as it was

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

### Requirement: Device tabs call for attention
Each time the author chooses a map in the list, the tabs of its device configurations SHALL be animated for about a second, to show where the map is edited. With reduced motion preferred they MUST only change colour.

#### Scenario: Map chosen
- **WHEN** the author clicks a map of the list
- **THEN** its three device tabs are highlighted one after the other, and go back to how they were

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

### Requirement: Map graphics stands out
In global and map sections, Map graphics SHALL have the frame, the title size and the large illustration of Board definition, and take the whole line, also while it is folded.

#### Scenario: Folded in a map section
- **WHEN** the author opens a map section
- **THEN** Map graphics is folded, with the golden frame, its illustration, its title and its summary, and a click on its header opens it

#### Scenario: Global section
- **WHEN** the author opens a global section, which has no Board definition
- **THEN** Map graphics is its only menu with the golden frame
