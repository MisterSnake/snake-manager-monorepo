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
Leaving a game started from the editor page SHALL return the author to the same editor view (same open panels, selected map and tab) without a page navigation. The player's exit button MUST say it returns to the editor, and when the adventure is cleared its button MUST say "Return to editor".

#### Scenario: Closing the game
- **WHEN** the author closes the player of a game started from the editor page
- **THEN** the editor is shown again as it was, and the button they used read "Exit to editor"

#### Scenario: Adventure cleared
- **WHEN** the author completes the last map of the adventure played from the editor page
- **THEN** a "Return to editor" button appears, and clicking it closes the game and shows the editor as it was
