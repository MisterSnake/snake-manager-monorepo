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
The game's graphic SHALL offer its settings: the colour, the light colours and the softness of the snake's head and body, of each enemy and of the fruit; the eyes of the head and of the enemies; the leaves and the stem of the fruit; and the turns per lap of an enemy's spheres. The preview MUST follow them.

#### Scenario: Blue snake
- **WHEN** the author adjusts the snake's head and sets a blue colour
- **THEN** the preview is blue, and the section is saved with that colour alone in the `default_graphic` of the head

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
A wall zone SHALL be able to use the game's walls with its own colour, bevel proportion, size, transparency and tints. Those left off MUST show and use the style of the walls, then that of the beveled blocks, and the map's colour. The board MUST show them.

#### Scenario: Red corner
- **WHEN** the author marks a corner, chooses "Game's default" and sets a red colour
- **THEN** the board shows those walls red with the bevel of the rest

#### Scenario: Zone without settings
- **WHEN** a zone chooses "Game's default" without settings over cells of another zone
- **THEN** it can be saved, and those cells show the game's walls

### Requirement: Adjusting all the walls
For the walls of a section, adjusting the game's graphic SHALL open the style of the default walls.

#### Scenario: From the Walls place
- **WHEN** the author adjusts the walls while they use the game's graphic
- **THEN** the style of the walls is shown, and what is changed there is saved as that style
