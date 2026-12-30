# Spec Delta

## ADDED Requirements

### Requirement: Choosing the game's graphic
Every place of an element (snake's head and body, items, both enemies, walls, one item, a wall zone) SHALL offer "Game's default" beside the templates, drawn by the engine. Once chosen it MUST come before the inherited graphic. Effects do not offer it.

#### Scenario: Back to the game's fruit
- **WHEN** the global section chooses "Coin" for the items and a map chooses "Game's default"
- **THEN** the items of that map look like the game's fruit

#### Scenario: Untouched
- **WHEN** a section where no graphic was chosen is loaded and saved
- **THEN** no `default_graphic` is saved

### Requirement: Adjusting the game's graphic
The game's graphic SHALL offer its settings: the colour, the light colours and the softness of the snake's head and body, of each enemy and of the fruit; the eyes and the pupils of the head and of the enemies; the leaves and the stem of the fruit; and the turns per lap of an enemy's spheres. The preview MUST follow them.

#### Scenario: Blue snake
- **WHEN** the author adjusts the snake's head and sets a blue colour
- **THEN** the preview is blue, and the section is saved with that colour alone in the `default_graphic` of the head

#### Scenario: Pupils
- **WHEN** the author sets a red colour for the pupils of the snake's head
- **THEN** the black part of its eyes is red in the preview and on the board, and nothing else of the head changes

#### Scenario: One enemy
- **WHEN** the author sets 3 turns per lap for the normal enemy
- **THEN** its preview turns faster and the erratic enemy does not change

### Requirement: Settings left to the game
Each setting SHALL be off until the author turns it on, showing the value it inherits from the styles or that the game decides. Turning it on MUST start at the value in effect.

#### Scenario: Colour of the leaves
- **WHEN** the author turns on the colour of the leaves
- **THEN** it starts at the green of the game's fruit

#### Scenario: Softness from the style
- **WHEN** the style of the spheres has softness 80 and the author turns on the softness of the fruit
- **THEN** it starts at 80

### Requirement: Game's fruit in one item
An item and a Fruit template SHALL be able to use the game's fruit with settings of their own, shown in the item's row, and each setting of a Fruit template MUST be able to be a parameter.

#### Scenario: Yellow and green
- **WHEN** two items use the game's fruit, one yellow and one green
- **THEN** each row and each item in the game has its colour

#### Scenario: Colour as a parameter
- **WHEN** the colour of the fruit is a parameter of a Fruit template and two items give it different values
- **THEN** each item has its colour

### Requirement: Default walls in a zone
A wall zone SHALL be able to use the game's walls with its own colour, bevel proportion, size, transparency and tints. Those left off MUST show and use the settings of the walls, then that of the beveled blocks, and the map's colour. The board MUST show them.

#### Scenario: Red corner
- **WHEN** the author marks a corner, chooses "Game's default" and sets a red colour
- **THEN** the board shows those walls red with the bevel of the rest

#### Scenario: Zone without settings
- **WHEN** a zone chooses "Game's default" without settings over cells of another zone
- **THEN** it can be saved, and those cells show the game's walls

### Requirement: One group for the walls
A section SHALL offer the graphic of all its walls and its wall zones in one group, "Walls", between the elements and the effects, and MUST NOT offer the walls among the elements.

#### Scenario: Group of the walls
- **WHEN** the author opens "Walls"
- **THEN** the graphic of all the walls is first and the zones are below it, and "Elements" has the snake, the item and the enemies only

### Requirement: One group for the colours and the styles
The choice between the same colours and separate ones for the walls and the background, and those colours with their variations, and the styles of the spheres and the beveled blocks SHALL be in one group, "Colours and styles", after the effects. The group MUST say which of them are set while it is closed.

#### Scenario: Group of the colours
- **WHEN** a map sets its base colour and the author opens "Map graphics"
- **THEN** "Colours and styles" is below "Effects", says "Base colour", and has the colours first and the styles below

### Requirement: Colours of the walls and of the background
The colour and the variation of the walls SHALL be together, and so SHALL those of the background when it has its own, each with a sample. The choice for the background MUST say "Same as the walls", "The map's colour" while all the walls have a graphic or a colour of their own, or, when its colours are inherited, where from. The channels of a colour SHALL be shown only when asked for or when one is a calculation.

#### Scenario: Background with its own colours
- **WHEN** the author chooses "Its own" for the background
- **THEN** "Walls" and "Background" each have their colour, their variation and a sample

#### Scenario: Inherited background
- **WHEN** a map sets no background colours and the adventure's general section does
- **THEN** the choice says "Inherited from the adventure's general section"

#### Scenario: Colour with a calculation
- **WHEN** a channel of a saved colour is a calculation
- **THEN** its channels are shown without asking for them

### Requirement: Adjusting all the walls
For the walls of a section, adjusting the game's graphic SHALL show there the colour, the bevel proportion, the size, the transparency and the tints of all the default walls. The colour MUST be of the walls only: it wins over the section's base colour and neither one changes the other. The styles MUST NOT offer the settings of the walls apart.

#### Scenario: From the Walls place
- **WHEN** the author adjusts the walls while they use the game's graphic
- **THEN** the settings of the walls are shown in that place, and what is changed there is saved as the style of the walls

#### Scenario: Walls with a graphic
- **WHEN** the walls have a graphic that is not the game's, chosen in the section or inherited
- **THEN** the colours of the walls say once that all the walls have their own graphic, where it comes from when it is inherited, and what the colours still apply to

#### Scenario: Colour of the walls
- **WHEN** a map has a blue base colour and the author gives all the walls a red one
- **THEN** the walls are red in the preview, on the board and in the game, the base colour stays blue, and changing it leaves the walls red

#### Scenario: Colour of the walls beside the map's
- **WHEN** all the walls have a colour of their own, chosen in the section or inherited
- **THEN** "Colours and styles" says so, and what the map's colour still applies to

## MODIFIED Requirements

### Requirement: Walls on the board
The board SHALL draw each wall with a still picture of the graphic it has in the game: that of the last zone over it that has one, else the default for walls, else the game's own with the styles in effect, in the colour of all the walls or, without one, the map's. It MUST follow unsaved edits of the graphics, zones and styles. A wall whose graphic cannot be drawn stays grey.

#### Scenario: Walls without a graphic
- **WHEN** no section chooses a graphic for the walls
- **THEN** the walls of the board look like the game's own

#### Scenario: Walls with graphics
- **WHEN** a zone gives column 0 the graphic "Ice" and the author chooses "Lava" for the walls
- **THEN** at once the walls of column 0 look like "Ice" and the rest like "Lava"

#### Scenario: Walls with a style
- **WHEN** the author changes the bevel proportion of the walls to 45
- **THEN** at once the default walls of the board have it
