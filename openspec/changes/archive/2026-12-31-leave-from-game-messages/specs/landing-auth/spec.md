# Spec Delta

## MODIFIED Requirements

### Requirement: Leaving a game
When full screen is left during a game, the editor SHALL pause the game. From engine 1.12.0 the game's own messages offer to leave, and leaving there MUST close the player; the editor SHALL then show no exit button, and "Back to full screen" only on touch devices, because on a computer Enter goes back to it. With an older engine the editor SHALL offer "Back to full screen" and "Exit to list". On exit or route change it MUST destroy the game.

#### Scenario: Accidental escape
- **WHEN** the user presses Esc during a game
- **THEN** the game is paused and they can return to full screen without losing it

#### Scenario: Browser back
- **WHEN** the user goes back during a game
- **THEN** the game is destroyed and the keyboard works normally again

#### Scenario: Leaving from the pause
- **WHEN** the user presses Esc in the pause of a game of engine 1.12.0
- **THEN** the player closes and the page it was started from is shown

#### Scenario: Buttons on a computer
- **WHEN** full screen is left on a computer during a game of engine 1.12.0
- **THEN** only the game's pause message is shown, without buttons of the editor over the board

#### Scenario: Buttons on a touch device
- **WHEN** full screen is left on a touch device during a game of engine 1.12.0
- **THEN** the editor offers only "Back to full screen"

#### Scenario: Older engine
- **WHEN** full screen is left during a game of an engine older than 1.12.0
- **THEN** the editor offers "Back to full screen" and "Exit to list"
