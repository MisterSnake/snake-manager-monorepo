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
The board SHALL draw each wall with a still picture of the graphic it has in the game: that of the last zone over it that has one, else the default for walls, else the game's own in the map's colour. It MUST follow unsaved edits of the graphics and zones. A wall whose graphic cannot be drawn stays grey.

#### Scenario: Walls without a graphic
- **WHEN** no section chooses a graphic for the walls
- **THEN** the walls of the board look like the game's own

#### Scenario: Walls with graphics
- **WHEN** a zone gives column 0 the graphic "Ice" and the author chooses "Lava" for the walls
- **THEN** at once the walls of column 0 look like "Ice" and the rest like "Lava"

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
