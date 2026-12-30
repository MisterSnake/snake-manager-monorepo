# graphic-templates Specification

## Purpose

Graphics of the game's elements kept as templates: what a graphic template holds, how it is previewed with its parameters, and what the author can see and change of it.

## Requirements

### Requirement: Graphic template types
There SHALL be six graphic template types: snake head, snake body, item, enemy, wall and effect. A graphic template can be a map template, a user template, a public template or an inner template. The type list for adding a template by hand MUST NOT offer them.

#### Scenario: Adding a template by hand
- **WHEN** the author adds a template to a section's library
- **THEN** no graphic type is offered

#### Scenario: Listed with its type
- **WHEN** the user has a wall graphic among their user templates
- **THEN** My Templates lists it with the type "Wall graphic"

### Requirement: Self-contained graphics
A graphic template SHALL use only its own inner templates. The API MUST refuse a graphic user template that uses a map, user or public template.

#### Scenario: Graphic that uses a user template
- **WHEN** a graphic user template is created with a use of another user template in its body
- **THEN** the API refuses it

### Requirement: Structure check
The API SHALL check the structure of a graphic when a user template is created and when one is published, and MUST refuse one that does not fit its type or is larger than 64 KB.

#### Scenario: Unknown shape
- **WHEN** a graphic is created with a shape the game does not have
- **THEN** the API refuses it and nothing is stored

#### Scenario: Parameters in the graphic
- **WHEN** a graphic's size is a parameter with a default value
- **THEN** the graphic is accepted

### Requirement: Parameter information
Each parameter of a graphic template SHALL have a label and a type (number or colour), and a number MAY have a minimum, a maximum and a step. The information MUST match the parameters of the graphic, and each default value MUST fit it. It SHALL be kept on conversion and publication.

#### Scenario: Colour parameter
- **WHEN** a graphic has the parameter "Body colour" of type colour
- **THEN** the editor shows a colour picker with that label

#### Scenario: Number with a range
- **WHEN** a parameter goes from 20 to 120
- **THEN** its control does not leave that range

#### Scenario: Parameter that does not exist
- **WHEN** a graphic is created with information about a parameter it does not declare
- **THEN** the API refuses it

### Requirement: Graphics cannot be edited
The editor SHALL NOT offer to edit a graphic template's body, parameters or inner templates, and the API MUST refuse to change them in a user template. Its name, description and enabled state can change.

#### Scenario: Changing the name
- **WHEN** the user renames a graphic user template
- **THEN** the new name is saved and the graphic is the same

#### Scenario: Changing the body through the API
- **WHEN** a request changes the body of a graphic user template
- **THEN** the API refuses it

### Requirement: The JSON is not shown
The editor SHALL NOT show the JSON of a graphic template nor of its inner templates, anywhere. It shows the preview, the description and the parameters.

#### Scenario: Opening a graphic in the library
- **WHEN** the author opens a graphic map template in a section's library
- **THEN** they see its name, description, preview and parameters, and no body or inner template list

### Requirement: Preview
Every place that shows a graphic template's detail SHALL show it drawn and animated by the engine, over a soft grey grid of the board's cells.

#### Scenario: Animated graphic
- **WHEN** the user opens the detail of an animated wall graphic
- **THEN** the wall is drawn and moves as in the game

#### Scenario: Size of the element
- **WHEN** the user opens the detail of an item graphic
- **THEN** it is drawn in the middle cell of a soft grid of 3 by 3 cells, so its size can be compared with a cell

#### Scenario: Graphic that depends on its cell
- **WHEN** a graphic uses its column and row
- **THEN** it is drawn with both at 0

#### Scenario: Graphic that cannot be drawn
- **WHEN** the engine finds an error in a graphic
- **THEN** the editor says the graphic cannot be shown, without the technical detail

### Requirement: Trying parameters
The preview SHALL let the user change the value of each parameter and see the result at once. Trying values MUST NOT change the template.

#### Scenario: Another colour
- **WHEN** the user changes the parameter "Body colour" to blue in the detail
- **THEN** the preview turns blue, and opening the detail again shows the default colour

### Requirement: Situation in the preview
The preview of a snake head, a snake body or an enemy SHALL let the user choose the direction, and that of a snake also the state and the action, among those the graphic draws differently.

#### Scenario: Head that eats
- **WHEN** a snake head has a drawing of its own for eating and the user chooses it
- **THEN** the preview shows the head eating

#### Scenario: Head without variants
- **WHEN** a snake head looks the same in every state
- **THEN** no state selector is shown

### Requirement: Variables in the preview
Inside an adventure, a preview SHALL use the values the game's and the map's variables have for the map and device being edited. Outside one, it SHALL use sample values and MUST say so when the graphic reads a variable.

#### Scenario: Colour of the map
- **WHEN** a graphic uses the map's base colour and is previewed in a map whose base colour is green
- **THEN** it is drawn green

#### Scenario: In My Templates
- **WHEN** the same graphic is opened in My Templates
- **THEN** it is drawn with a sample colour and a note says that it changes with the map

### Requirement: Converting a graphic map template
A graphic map template SHALL be convertible into a user template like the other supported types, keeping its description, parameters and inner templates.

#### Scenario: Converting a snake head
- **WHEN** the author converts the snake head "Dragon" of a map into a user template
- **THEN** My Templates holds "Dragon" with the same preview, description and parameters, and its uses in the adventure now refer to it

### Requirement: Publishing a graphic
A graphic user template SHALL be publishable under the rules of `public-templates`, and the publication dialog MUST show its preview.

#### Scenario: Publishing an enemy
- **WHEN** the creator opens Publish for an enemy graphic
- **THEN** the dialog shows its preview, and the published version keeps the parameter information

### Requirement: Styles in the preview
Inside an adventure, a preview SHALL draw a graphic with the styles in effect for the map and device being edited, unsaved ones of the section included. Outside one, it MUST draw it without styles.

#### Scenario: Coloured light
- **WHEN** a map sets a green light for the spheres and the author previews a graphic with spheres there
- **THEN** its spheres fade to green, and in My Templates the same graphic fades as usual

### Requirement: New shapes in templates
Graphic templates that use the beveled block or the new keys of a sphere SHALL be accepted when created, published and used.

#### Scenario: Wall of blocks
- **WHEN** a wall graphic with a `beveled_block` whose colour is a parameter is created
- **THEN** it is accepted, and its preview offers that colour

### Requirement: Formula as the default of a colour parameter
The default value of a colour parameter SHALL be a colour, a colour variable or a formula made of fixed operations. The API MUST refuse any other value, and the colour generated for each cell in a graphic that is not a wall.

#### Scenario: Wall in the map's colour
- **WHEN** a wall graphic whose parameter "Main colour" has the default `"{{cell_generated_color}}"` is created
- **THEN** it is accepted, and its control starts at the generated colour

#### Scenario: Item with the generated colour
- **WHEN** an item's graphic has that default
- **THEN** the API refuses it

#### Scenario: Default that changes over time
- **WHEN** a colour parameter has a `gradient` as its default
- **THEN** the API refuses it

### Requirement: Trying a formula
Where the values of a graphic can be tried, its colour parameters SHALL take formulas, and the preview MUST follow them.

#### Scenario: Lighter wall
- **WHEN** the user adds a step "Lighten" of 30 % to the main colour of a wall in its detail
- **THEN** the preview is lighter, and the template does not change
