# Spec Delta

## MODIFIED Requirements

### Requirement: Choosing the game's graphic
Every place of an element (snake's head and body, items, both enemies, walls, one item, a wall zone) and every place of an effect (eating an item, a crash with a wall or with each enemy, the effect of one item when eaten, the crash effect of a wall zone) SHALL offer "Game's default" beside the templates, drawn by the engine. Once chosen it MUST come before the inherited graphic.

#### Scenario: Back to the game's fruit
- **WHEN** the global section chooses "Coin" for the items and a map chooses "Game's default"
- **THEN** the items of that map look like the game's fruit

#### Scenario: Back to the game's crash
- **WHEN** the global section chooses the effect "Sparks" for crashing into a wall and a map chooses "Game's default"
- **THEN** crashing into a wall of that map plays the game's own effect

#### Scenario: Untouched
- **WHEN** a section where no graphic was chosen is loaded and saved
- **THEN** no `default_graphic` is saved

## ADDED Requirements

### Requirement: Adjusting the game's effects
The game's effect in each place SHALL offer, within the limits of the engine, its duration in turns, its reach in cells (with decimals), its size, its rays, its rotation, its movement (slows down, steady or speeds up), the moment from which it fades out and its transparency. The preview MUST follow them.

#### Scenario: Longer crash
- **WHEN** the author adjusts the crash with a wall and sets a duration of 30 turns
- **THEN** its preview lasts longer, and the section is saved with that duration alone in the `default_graphic` of that effect

#### Scenario: One enemy
- **WHEN** the author sets a green colour for the crash with the normal enemy
- **THEN** its preview is green, and that of the erratic enemy stays red

#### Scenario: Reach with decimals
- **WHEN** the author moves the reach of the crash with a wall one step up from its usual value
- **THEN** it is 1.6 cells

### Requirement: Settings of the shapes of an effect
A crash with a wall SHALL also offer the colours of its stars, their outline and their points; a crash with an enemy and eating, the colour, the light colours and the softness of their balls. The place of the crash with a wall SHALL say that the snake crashing into itself plays the same effect.

#### Scenario: Settings of its shapes
- **WHEN** the author opens the settings of the crash with a wall and then those of eating
- **THEN** only the first has the points and colours of the stars, and only the second has light colours and softness

### Requirement: Usual values of an effect
Each setting of an effect SHALL be off until the author turns it on. While off it MUST show the value that applies: that of the style of the spheres where one is set, or else the game's, which can differ between effects. Turning it on MUST start at that value, so that it does not change how the effect looks, except for the light colours and the softness that the game decides.

#### Scenario: Reach of each effect
- **WHEN** the author looks at the reach of the crash with a wall and at that of eating, both off
- **THEN** the first says 1.5 cells and the second 5 cells

#### Scenario: Turning on the fade
- **WHEN** the author turns on the fade of the effect of eating
- **THEN** it starts at 100 %, which does not fade, and the preview stays the same

#### Scenario: Turning a setting off
- **WHEN** the author turns off the only setting of an effect
- **THEN** the effect looks like the game's, and is still chosen as "Game's default"

### Requirement: Colours of the stars
The colours of the stars SHALL be a list of 1 to 12 colours, taken in turn, that can be added, changed, reordered and removed. The last one left MUST NOT be removable. Each can be a fixed colour, one of the map's or made from them.

#### Scenario: White and blue stars
- **WHEN** the author turns on the colours of the stars, leaves two of them and makes them white and blue
- **THEN** the preview alternates white and blue stars

#### Scenario: Limits of the list
- **WHEN** the list has 12 colours, or only one
- **THEN** with 12 no other can be added, and with one it cannot be removed

### Requirement: Preview of an effect that spreads far
The preview of an effect SHALL show it whole and keep its place on the page, whatever its settings: one that reaches further is drawn smaller.

#### Scenario: Reach of 10 cells
- **WHEN** the author raises the reach of a crash to 10 cells
- **THEN** the preview keeps its size on the page and no shape is cut at its edges

### Requirement: Game's effect in one item or zone
An item, a Fruit template and a wall zone SHALL be able to use the game's effect with settings of their own. In a Fruit template and in a section template each setting MUST be able to be a parameter. A zone with only the game's effect is complete.

#### Scenario: Two fruits
- **WHEN** two items use the game's effect when eaten, one blue and one yellow
- **THEN** eating each one plays its colour, and the other items keep the effect of their map

#### Scenario: Duration as a parameter
- **WHEN** the duration of the effect is a parameter of a Fruit template and two items give it different values
- **THEN** each effect lasts what its item says

#### Scenario: Zone with only an effect
- **WHEN** a wall zone chooses "Game's default" as its crash effect and no wall graphic
- **THEN** the section can be saved, and crashing there plays that effect

### Requirement: Kept settings of an effect
A setting of an effect that the editor cannot edit SHALL be shown read-only and saved unchanged, and a value outside its limits MUST be reported beside its place without blocking the save.

#### Scenario: Setting with a game value
- **WHEN** an adventure whose crash has the duration `"{{map_current_level}}"` is loaded and saved
- **THEN** that setting is shown read-only and saved unchanged

#### Scenario: Out of range
- **WHEN** a loaded adventure has 40 rays in the effect of eating
- **THEN** the check says that the rays of that effect must be at most 16, and the section can be saved
