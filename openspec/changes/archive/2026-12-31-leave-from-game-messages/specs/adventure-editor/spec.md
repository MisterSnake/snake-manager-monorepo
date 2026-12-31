# Spec Delta

## MODIFIED Requirements

### Requirement: Returning to the editor after playing
Leaving a game started from the editor page SHALL return the author to the same editor view (same open panels, selected map and tab) without a page navigation. With an engine older than 1.12.0, whose messages do not offer to leave, the player's exit button MUST say it returns to the editor, and when the adventure is cleared its button MUST say "Return to editor".

#### Scenario: Closing the game
- **WHEN** the author closes the player of a game started from the editor page
- **THEN** the editor is shown again as it was, and with an engine older than 1.12.0 the button they used read "Exit to editor"

#### Scenario: Adventure cleared
- **WHEN** the author completes the last map of the adventure played from the editor page, with an engine older than 1.12.0
- **THEN** a "Return to editor" button appears, and clicking it closes the game and shows the editor as it was
