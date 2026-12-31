# adventure-list Specification

## Purpose

The editor's list of the signed-in author's own adventures: what it shows about each adventure and what the author can do from it, including playing an adventure in the in-app player.

## Requirements

### Requirement: Publication status in the list
Each saved adventure in the editor's adventure list SHALL show whether it is published or a draft, from its `ready` flag as stored on the server.

#### Scenario: Published and draft adventures
- **WHEN** the list shows an adventure with `ready: true` and another with `ready: false`
- **THEN** the first shows a "Published" badge and the second a "Draft" badge

#### Scenario: Publishing from the preview
- **WHEN** the author publishes a draft from the preview in the adventure editor (its Description panel) and goes back to the list
- **THEN** that adventure's badge is "Published"

### Requirement: Play an adventure from the list
Each saved adventure in the editor's adventure list SHALL offer a Play button that starts that adventure, from its first map, in the in-app full-screen player, with the configuration currently stored on the server. Drafts MUST be playable by their owner.

#### Scenario: Playing a draft
- **WHEN** the author clicks Play on a draft adventure
- **THEN** the player opens in full screen and starts that adventure from its first map

#### Scenario: Adventure being created or deleted
- **WHEN** an adventure is still being named (not saved yet) or a delete confirmation is open
- **THEN** no Play button is offered

#### Scenario: Engine or adventure cannot be loaded
- **WHEN** the engine or the adventure's configuration fails to load after Play
- **THEN** the player closes, a warning is shown, and the list stays as it was

### Requirement: Returning to the list after playing
Leaving a game started from the adventure list SHALL return the author to the same list, in the same state (same selection and scroll position), without a page navigation.

#### Scenario: Closing the game
- **WHEN** the author closes the player of a game started from the list
- **THEN** the adventure list is shown again with the same adventure selected

### Requirement: Offering the return when an adventure is cleared
When the player completes an adventure started from a list (the author's or the published one), the game window SHALL offer to go back to the list. From engine 1.12.0 the game's own message offers it, also when the game is lost and in a random adventure, and the editor MUST NOT show a button over the game. With an older engine the editor SHALL show a "Return to list" button when the adventure is cleared; losing SHALL NOT show it, and a random adventure does not have it.

#### Scenario: Adventure cleared
- **WHEN** the player completes the last map of an adventure started from a list, with an engine older than 1.12.0
- **THEN** a "Return to list" button appears, and clicking it closes the game and shows the same list

#### Scenario: Game lost
- **WHEN** the player loses every life, with an engine older than 1.12.0
- **THEN** no "Return to list" button appears and the game restarts as before

#### Scenario: Leaving from the last message
- **WHEN** an adventure of engine 1.12.0 is cleared or lost and the player leaves from its message
- **THEN** the game closes and the same list is shown

#### Scenario: Restart after clearing the adventure
- **WHEN** the player clears an adventure of engine 1.12.0 and restarts it
- **THEN** no button of the editor is over the new game

### Requirement: Details of an adventure in the list
Selecting an adventure in the list SHALL show its details right below it, only to read: its whole description and its creation date. Selecting it again MUST close them; the row's buttons neither open nor close them. The list MUST NOT offer changing the name, the description or whether it is published; the adventure editor does.

#### Scenario: Details of an adventure
- **WHEN** the author clicks an adventure of the list
- **THEN** its description and creation date open right below it, with no field to edit them

#### Scenario: Closing the details
- **WHEN** the author clicks again the adventure whose details are open
- **THEN** its details close
