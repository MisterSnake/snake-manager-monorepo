# map-graphic-styles Specification

## Purpose

Lets an author colour the background apart from the walls, and choose how the game shades its spheres, beveled blocks and default walls, for the whole adventure or for one map.

## Requirements

### Requirement: Background apart from the walls
Global and map sections SHALL let the author choose between the same colours for walls and background, and separate ones. With separate colours, the background has its own colour and its own variation (0 to 255), used as chosen. Going back to the same colours MUST remove both from the section.

#### Scenario: Dark background
- **WHEN** the author chooses separate colours and a black background in a map
- **THEN** the section is saved with `background_base_color: {red: 0, green: 0, blue: 0}`, and its `base_color` does not change

#### Scenario: Back to one colour
- **WHEN** the author goes back to the same colours and saves
- **THEN** the section has neither `background_base_color` nor `background_color_variation`

### Requirement: Separating does not change the look
Choosing separate colours SHALL start at the colour and the variation the background already has in the saved map.

#### Scenario: Starting value
- **WHEN** a saved map with a green base colour is given separate colours
- **THEN** the background starts at the shade it has in the game, not at the base colour

### Requirement: Style of the spheres
Global and map sections SHALL offer the light colours, the softness (1 to 100) and the direction of the light (0 to 360 degrees) of every sphere the game draws. Each light has a colour and an intensity from 0 to 100, and their order can be changed.

#### Scenario: Strange light
- **WHEN** the author adds a purple light at 10 and a cyan one at 50 in the global section
- **THEN** it is saved with both in `graphic_styles.spheres.light_colors`, in that order, and the sample shows them

### Requirement: Style of the beveled blocks
Global and map sections SHALL offer the proportion of the bevel (0 to 50) and the tints of its sides. Each tint has a side and does one of three things: "Lighten or darken" by an amount (-255 to 255), "Mix with a colour" or "Lighten with a colour", these with an intensity (0 to 100). A tint with a colour and no `blend` MUST be shown as "Mix with a colour" and saved as it was.

#### Scenario: Usual bevel
- **WHEN** the author turns on the tints
- **THEN** the list starts with left +10, top +20, right -20 and bottom -30

#### Scenario: Tint that only lightens
- **WHEN** the author changes a tint from "Mix with a colour" to "Lighten with a colour"
- **THEN** it keeps its colour and intensity, is saved with `blend: "screen"`, and the sample shows no side darker than the block because of it

### Requirement: Style of the default walls
Global and map sections SHALL offer the colour, the proportion, the size (0 to 100), the transparency (0 to 100) and the tints of the walls drawn with the game's graphic. A setting turned on MUST start at the value of the beveled blocks, when they have one, and the colour at the map's. Without a colour of their own the walls have the base colour; the variation applies to both.

#### Scenario: From the blocks
- **WHEN** the beveled blocks have proportion 40 and the author turns on the proportion of the walls
- **THEN** it starts at 40

#### Scenario: One colour for every wall
- **WHEN** the author wants all the walls in one exact colour
- **THEN** the colour of all the walls with a variation of 0 gives it, and the base colour does not change

### Requirement: Optional styles
Every style setting SHALL be off until the author turns it on, showing the value it inherits and from where, or that the game decides. Loading and saving a section without changing them MUST add no key.

#### Scenario: Untouched
- **WHEN** an adventure without styles is loaded, its game speed is changed and it is saved
- **THEN** it has no background key and no `graphic_styles`

#### Scenario: Inherited
- **WHEN** the global section sets the softness and a map does not
- **THEN** the map shows that value as inherited from the global section

#### Scenario: Usual shading in one map
- **WHEN** the global section sets lights and a map chooses the usual shading
- **THEN** the map is saved with `light_colors: []`

### Requirement: Kept style values
A style value the editor cannot edit SHALL be shown read-only, saved unchanged, and offered to be cleared.

#### Scenario: Softness from a variable
- **WHEN** a section has `softness: "{{map_current_level}}"` and is saved without touching it
- **THEN** the value is saved unchanged

### Requirement: Background made from the map
The colour of a separate background SHALL take a formula, which can start from the map's colour.

#### Scenario: Dark version
- **WHEN** the author sets the background of the global section to the map's colour darkened by 80 %
- **THEN** each map has a background in the dark shade of its own colour, also when that colour is random

### Requirement: Formulas in the styles
Each light, each tint with a colour and the colour of all the walls SHALL take a formula. A light with a fixed colour MUST be saved as before.

#### Scenario: Light in the map's colour
- **WHEN** the author adds a light with the map's colour lightened by 50 % and intensity 30
- **THEN** it is saved as `{color: {light: {color: "{{map_base_color}}", quantity: 50}}, intensity: 30}`, and the sample shows it

#### Scenario: Fixed light
- **WHEN** a section with a fixed purple light is loaded and saved
- **THEN** its JSON does not change

### Requirement: How a light is mixed
Each light SHALL offer two ways of mixing: "Only lightens", saved without `blend`, and "Blends", saved as `blend: "normal"`. A light without `blend`, new or saved before, MUST be shown as "Only lightens". The editor SHALL say what each way does.

#### Scenario: New light
- **WHEN** the author adds a light
- **THEN** it is white, only lightens and is saved without `blend`

#### Scenario: Light saved before
- **WHEN** a section with a light without `blend` is loaded
- **THEN** it shows "Only lightens", and saving the section does not change it

#### Scenario: Pale eyes
- **WHEN** the snake's head has lights that only lighten
- **THEN** no part of the eyes is darker in the preview than their own colour

#### Scenario: Older engine
- **WHEN** an adventure with a light that only lightens is opened with an engine older than 1.10.0
- **THEN** the editor warns that it needs a newer one
