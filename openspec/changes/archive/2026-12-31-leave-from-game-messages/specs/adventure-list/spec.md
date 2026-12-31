# Spec Delta

## MODIFIED Requirements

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
