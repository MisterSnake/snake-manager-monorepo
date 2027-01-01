# graphic-assignment Specification

## Purpose

Choosing which graphic each element and effect of an adventure uses, for the whole game, a map, a zone of walls or a single item, always through graphic templates.

## Requirements

### Requirement: Default graphics
Global and map sections, for all devices or for one, SHALL let the author choose a graphic template for the snake's head, the snake's body, the items, the normal enemies, the erratic enemies and the walls. Only templates of the matching type visible from that section SHALL be offered.

#### Scenario: Snake for the whole game
- **WHEN** the author chooses the user template "Dragon head" for the snake's head in the global general section
- **THEN** every map that does not choose another one shows that head

#### Scenario: Another wall on one map
- **WHEN** map 2 chooses a wall graphic and the global section another one
- **THEN** map 2 shows its own and the rest show the global one

#### Scenario: Matching type
- **WHEN** the author chooses the graphic of the enemies
- **THEN** only enemy graphics are offered

### Requirement: Default effects
Global and map sections SHALL let the author choose an effect graphic for when an item is eaten and for when the player crashes into a wall, a normal enemy or an erratic enemy.

#### Scenario: Crash into a wall
- **WHEN** a map chooses the effect "Sparks" for crashing into a wall
- **THEN** crashing into a wall of that map plays "Sparks"

### Requirement: Graphic of an item
Each item of a fruit list, and each Fruit template, SHALL be able to have its own graphic and its own effect when eaten, which come before the default ones. Each row of the fruit list SHALL show the item's graphic.

#### Scenario: Golden fruit
- **WHEN** an item chooses the graphic "Coin" and no effect
- **THEN** that item looks like "Coin", and eating it plays the default effect

#### Scenario: Look of each item in the list
- **WHEN** a fruit list holds an item with its own graphic, one whose template sets a graphic and one with neither
- **THEN** each row shows, before the position, the graphic that item has in the game

#### Scenario: Published with its graphic
- **WHEN** a Fruit user template uses the user graphics "Coin" and "Sparks" and is published
- **THEN** the published version holds both as inner templates, and in another creator's adventure the item looks the same

### Requirement: Parameters of a chosen graphic
A chosen graphic SHALL offer its parameters with the controls of `graphic-templates` and show its preview with the values set. The values belong to that use only.

#### Scenario: Two sizes of one graphic
- **WHEN** two items use the graphic "Coin", one with size 60 and the other with size 100
- **THEN** each preview, and each item in the game, has its own size

### Requirement: Inherited graphic
Where no graphic is chosen, the editor SHALL show which one applies: the inherited one with its preview and the section it comes from, or that the game's default is used, drawn by the engine. A chosen graphic can be cleared.

#### Scenario: Map without its own head
- **WHEN** a map chooses no head and the global section does
- **THEN** the map shows the global head's preview as inherited

#### Scenario: Default graphics of the game
- **WHEN** no section chooses a graphic for an element or an effect
- **THEN** its row shows the one the game draws by default, the wall in the map's colour

#### Scenario: Clearing
- **WHEN** the author clears the wall graphic of a map
- **THEN** the map saves none and shows the inherited one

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

### Requirement: Snake and enemies on the board
The board SHALL draw the snake and the confirmed enemies with a still picture of the graphic each has in the game, following unsaved edits. A snake's head MUST look away from its body, each piece to the one before, and an enemy to its direction. A snake with only a head, an enemy being placed or edited, and one whose graphic cannot be drawn keep their colour. The cell each confirmed enemy faces SHALL show an arrow in its direction.

#### Scenario: Snake on the board
- **WHEN** a drawn snake has its first body cell at the left of its head
- **THEN** its head looks right

#### Scenario: Enemies on the board
- **WHEN** the author places an enemy, chooses its direction and confirms it with Done
- **THEN** from then on it is shown with its graphic, looking to that direction, with an arrow in the next cell that way

### Requirement: Wall zones
Global and map sections SHALL let the author define wall zones: a range of columns and one of rows, either of which can be all of them, with a wall graphic, a crash effect or both. Where zones overlap, the later one in the list wins, and the order can be changed.

#### Scenario: Left border
- **WHEN** a zone covers column 0 and all the rows with the graphic "Ice"
- **THEN** the walls of the first column look like "Ice" and the rest keep the default wall

#### Scenario: Zone without a graphic or an effect
- **WHEN** a zone has neither
- **THEN** it is marked and the section cannot be saved until it is completed or removed

### Requirement: Marking a zone on the board
A map section with a drawn board SHALL let the author mark a zone by dragging over the board, and show the zones on it. Elsewhere, zones are written as ranges.

#### Scenario: Dragging a rectangle
- **WHEN** the author drags from column 2, row 1 to column 5, row 3
- **THEN** the zone covers columns 2 to 5 and rows 1 to 3

#### Scenario: Global section
- **WHEN** the author adds a zone in the global section
- **THEN** only the column and row fields are offered

#### Scenario: Zone outside the board
- **WHEN** the board is made smaller and a zone is left entirely outside
- **THEN** the zone is kept and marked with a warning

### Requirement: Zones replace inherited zones
The editor SHALL say that the zones of a section replace all those it would inherit, and SHALL offer to start from a copy of the inherited ones.

#### Scenario: Customizing a map
- **WHEN** the global section has two zones and the author chooses to customize them in a map
- **THEN** the map starts with a copy of both, and changing them leaves the global ones as they were

### Requirement: Graphics set by name
A graphic an adventure sets by name or with a definition written by hand SHALL be kept unchanged, together with the definitions it names, and shown read-only. The author can clear it or choose a template instead.

#### Scenario: Adventure with hand-written graphics
- **WHEN** an adventure with `graphic_elements` and names in `graphic_defaults` is loaded, its game speed is changed and it is saved
- **THEN** its graphics are saved unchanged

### Requirement: Notice about many animated walls
The editor SHALL show a notice when an animated graphic applies to more than 100 walls of a drawn board, because each one is drawn on every frame. It MUST NOT block saving.

#### Scenario: Animated border on a large board
- **WHEN** a map with 150 drawn walls chooses an animated wall graphic
- **THEN** the notice is shown and the map can be saved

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
The map's colour, the background's, their variations and the styles of the spheres and the beveled blocks SHALL be in one group, "Colors and styles", after the effects. The group MUST say which of them are set while it is closed.

#### Scenario: Group of the colours
- **WHEN** a map sets its base colour and the author opens "Map graphics"
- **THEN** "Colors and styles" is below "Effects", says "Map's color", and has the colours first and the styles below

### Requirement: Colours of the walls and of the background
The base colour of a section SHALL be called "Map's color" everywhere, as in the colours made from it. It and its variation SHALL be in one card and the background in another, each with a sample in its colour and variation. The card of the map's colour MUST say what uses it. That of the background MUST always offer "The map's color", or where its colours are inherited from, and "Its own", and show its own settings only with the second. The channels of a colour SHALL be shown only when asked for or when one is a calculation.

#### Scenario: Background with its own colours
- **WHEN** the author chooses "Its own" for the background
- **THEN** "Map's color" and "Background" each have their colour, their variation and a sample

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
- **THEN** "Map's color" says that all the walls have their own graphic, where it comes from when it is inherited, and does not name the walls among what uses it, only the zones with the game's walls

#### Scenario: Colour of the walls
- **WHEN** a map has a blue base colour and the author gives all the walls a red one
- **THEN** the walls are red in the preview, on the board and in the game, the base colour stays blue, and changing it leaves the walls red

#### Scenario: Colour of the walls beside the map's
- **WHEN** all the walls have a colour of their own, chosen in the section or inherited
- **THEN** "Map's color" says so, and names the walls among what uses it only if their colour is made from it

#### Scenario: Background made from it
- **WHEN** the background has a colour of its own that starts from the map's
- **THEN** "Map's color" names the background among what uses it

### Requirement: Formulas in the parameters of a chosen graphic
Each colour parameter of a chosen graphic SHALL take a formula, saved with that use only.

#### Scenario: Custom walls that vary
- **WHEN** the author chooses a wall graphic for all the walls and sets its colour to the one generated for the cell, with the hue turned 40 degrees
- **THEN** in a map test each wall has its own shade of the turned colour

#### Scenario: One graphic in two maps
- **WHEN** the general section uses a graphic with the map's colour darkened, and two maps have different base colours
- **THEN** each map draws it in its own dark colour

### Requirement: Generated colour on the board
The board SHALL draw a wall graphic that uses the generated colour with the map's colour, without its variation, as it draws the game's walls.

#### Scenario: Board of a green map
- **WHEN** the walls use the generated colour in a green map
- **THEN** every wall of the board shows the same green

### Requirement: Formulas in the settings of the game's graphic
Every colour in the settings of the game's own graphic SHALL take a formula, and its preview and the board MUST follow it.

#### Scenario: Snake that contrasts
- **WHEN** the author sets the snake's head and body to the map's colour with the hue turned 180 degrees
- **THEN** in each map the snake has the colour opposite to that map's

### Requirement: Generated colour in the game's walls
The colour and the tints of the game's walls, all of them or in a zone, SHALL offer the colour generated for each cell, and choosing it as the colour MUST say that the variation is already part of it.

#### Scenario: Greyer walls
- **WHEN** the author sets all the walls to the generated colour with its saturation lowered by 40 %
- **THEN** in a map test each wall has its own shade, less vivid than the map's colour

#### Scenario: On the board
- **WHEN** the same section is seen on the board
- **THEN** every wall shows the formula applied to the map's colour, without variation

### Requirement: Outline of the game's walls
The settings of the game's walls, of all of them and of a zone, SHALL offer the colour of the outline, saved as `border_color`, with the starting colours and steps of the colour of the walls. While it is not set the editor MUST say that it is black, or where it is inherited from, and turning it on MUST start with that colour. The preview and the board MUST show it.

#### Scenario: Green outline
- **WHEN** the author turns on the outline colour of all the walls and chooses a green
- **THEN** it is saved in `graphic_styles.walls.border_color`, and the walls of the preview and the board have a green outline

#### Scenario: Shade of its own wall
- **WHEN** the author makes the outline from the colour of each wall, darkened
- **THEN** in a map test the outline of each wall is a darker shade of it

#### Scenario: Outline of a zone
- **WHEN** a zone leaves its outline off and all the walls have a green one
- **THEN** the zone says that it comes from the settings of the walls

### Requirement: Buttons while choosing a graphic
While a graphic is being chosen, its row SHALL show a prominent Cancel in place of its buttons (Change or Choose, Generate, Adjust and Clear). Cancel MUST close the list and leave the graphic as it was. The button SHALL be shown once, and MUST stay in view while the list scrolls.

#### Scenario: Changing a graphic
- **WHEN** the author presses Change on the snake's head
- **THEN** the list opens and the row has Cancel, and neither Generate, Adjust nor Clear

#### Scenario: Cancelling
- **WHEN** the author presses Cancel
- **THEN** the list closes, the graphic is the same and its buttons are back

### Requirement: Accepting or undoing an adjustment
While a graphic is being adjusted, its row SHALL show prominent Ok and Cancel buttons in place of the others. The previews and the board MUST follow each change. Ok closes the settings and keeps the changes without saving them. Cancel closes them and puts back what there was when they were opened, and nothing else. A graphic with nothing to adjust shows only Close. The buttons SHALL be shown once, and MUST stay in view while the settings scroll.

#### Scenario: Ok
- **WHEN** the author adjusts the snake's head, sets a blue color and presses Ok
- **THEN** the settings close, the head is blue in its preview and on the board, and the section has unsaved changes

#### Scenario: Cancel
- **WHEN** the author adjusts a graphic with size 60, sets 100 and presses Cancel
- **THEN** the settings close and its size is 60 in the preview, on the board and in what is saved

#### Scenario: Cancel in an empty place
- **WHEN** the author adjusts the game's graphic in a place where none is chosen, changes a setting and presses Cancel
- **THEN** no graphic is chosen there

#### Scenario: Cancel in all the walls
- **WHEN** the author adjusts all the walls, changes their color and the map's color, and presses Cancel
- **THEN** the walls have the color they had and the map's color keeps the change

#### Scenario: Section without other changes
- **WHEN** a section has no unsaved changes and the author changes a setting of one of its graphics and presses Cancel
- **THEN** the section has no unsaved changes

#### Scenario: Saving with the settings open
- **WHEN** the author saves the section while a graphic is being adjusted
- **THEN** the changes are saved and the settings close, as with Ok

#### Scenario: Testing with the settings open
- **WHEN** the author tests the map while a graphic is being adjusted
- **THEN** the test has the changes, and afterwards the settings are still open and Cancel still undoes them

### Requirement: One graphic edited at a time
While a graphic of a section is being chosen, adjusted or previewed, the buttons of the section's other graphics, and the controls that change its wall zones, SHALL be disabled and say which graphic is being edited. An item's own graphics, and those of a template's body, count apart from the section's.

#### Scenario: Another element
- **WHEN** the author is adjusting the snake's head
- **THEN** the buttons of the snake's body, the item, the enemies, the walls, the effects and the zones are disabled until Ok or Cancel

#### Scenario: Folding the group
- **WHEN** the author folds the group of the graphic being adjusted
- **THEN** the changes are kept, as with Ok, and the other graphics can be edited

#### Scenario: Item
- **WHEN** the author is choosing an item's graphic in its dialog
- **THEN** the buttons of its effect when eaten are disabled

#### Scenario: Generated graphic for another place
- **WHEN** the author closes the dialog while a graphic is generated for the walls, adjusts the snake's head, and then accepts the result
- **THEN** the walls use it and the snake's head is still being adjusted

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
