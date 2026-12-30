## ADDED Requirements

### Requirement: Animations stopped while a game is open
The editor SHALL stop all its animations, both the graphics drawn by the engine and those of the page, from the moment a game is started (an adventure or a map test) until the player closes, and MUST then let them go on. Work that is not an animation MUST NOT stop.

#### Scenario: Testing a map with the graphics open
- **WHEN** the author starts a map test while "Map graphics" shows animated graphics
- **THEN** none of them is animated from the click on, including while the game loads

#### Scenario: Playing an adventure
- **WHEN** the user starts an adventure from any page of the site
- **THEN** the animations of that page stop in the same way

#### Scenario: Game paused outside full screen
- **WHEN** the player leaves full screen and the game is paused
- **THEN** the editor's animations are still stopped, also after going back to full screen

#### Scenario: Closing the player
- **WHEN** the player closes, by the exit button, by the end of a map test or because the game could not be started
- **THEN** the graphics that were moving go on from where they were

#### Scenario: Graphic shown during a game
- **WHEN** a graphic of the page underneath finishes loading while a game is open
- **THEN** it is drawn without moving, and starts to move when the player closes

#### Scenario: Still pictures
- **WHEN** the player closes
- **THEN** the graphics that were not animated before the game are still not animated

#### Scenario: Generating a graphic during a game
- **WHEN** a graphic is being generated and the author plays a map meanwhile
- **THEN** the generation goes on, and its result is there when the player closes
