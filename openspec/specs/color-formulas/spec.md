# color-formulas Specification

## Purpose

How an author makes a colour from another one, such as the colour of the map or the one generated for each wall, with steps that change it.

## Requirements

### Requirement: Starting colour and steps
A colour that takes formulas SHALL be edited as a starting colour and an ordered list of steps, which can be added, moved and removed. Without steps, it MUST be saved as the starting colour alone.

#### Scenario: Two steps
- **WHEN** the author starts from the map's colour, darkens it 20 % and turns its hue 30 degrees
- **THEN** it is saved as `{rotate_hue: {color: {darken: {color: "{{map_base_color}}", quantity: 20}}, degrees: 30}}`

#### Scenario: Another order
- **WHEN** the author moves the second step before the first
- **THEN** the saved formula turns the hue first

#### Scenario: Plain colour
- **WHEN** the author picks a fixed colour and adds no step
- **THEN** it is saved as `{red, green, blue}`, as before

### Requirement: Steps offered
The steps SHALL be: lighten, darken, lighten with a colour, mix with another colour, turn the hue, change the saturation, make more vivid, add to the three channels, and multiply by a colour, each with a short explanation. The second colour of a step can be fixed or a colour variable.

#### Scenario: Mixture with the background
- **WHEN** the author mixes the map's colour with 30 % of its background's
- **THEN** it is saved as `{bring_closer: {color1: "{{map_base_color}}", color2: "{{map_background_base_color}}", percentage: 30}}`

#### Scenario: Lighten with green
- **WHEN** the author lightens the map's colour with the green (0, 160, 60) at 50 %
- **THEN** it is saved as `{screen_colors: {color1: "{{map_base_color}}", color2: {red: 0, green: 160, blue: 60}, percentage: 50}}`

### Requirement: Amount of a step
The amount of a step SHALL take a number within the limits of the game or a calculation. An incomplete amount MUST NOT be saved.

#### Scenario: Darker each level
- **WHEN** the author sets the amount of "Darken" to "Map level times 10"
- **THEN** it is saved with `quantity: {multiply: ["{{map_current_level}}", 10]}`

#### Scenario: Out of range
- **WHEN** the author writes 150 in the amount of "Darken"
- **THEN** the amount is limited to 100

### Requirement: Generated colour only for walls
The colour generated for each cell SHALL be offered only where the colour is that of a wall, with a text saying that each wall gets its own.

#### Scenario: Wall
- **WHEN** the author edits a colour of a wall graphic
- **THEN** the starting colours include the one generated for the cell

#### Scenario: Item
- **WHEN** the author edits a colour of an item's graphic
- **THEN** it is not among them

### Requirement: Sample of the result
The control SHALL show the resulting colour as the game calculates it, with the colours of the map being edited. Without an engine that can calculate it, the formula MUST still be editable, without the sample.

#### Scenario: Map's colour
- **WHEN** the map is green and the author darkens the map's colour by 50 %
- **THEN** the sample is that dark green

#### Scenario: Older engine
- **WHEN** the installed engine is 1.9.0
- **THEN** the steps can be edited and saved, and there is no sample

### Requirement: Kept formulas
A formula the control cannot edit SHALL be shown read-only, saved unchanged, and offered to be cleared.

#### Scenario: Colour that changes over time
- **WHEN** a use of a graphic was saved with `color: {gradient: [...]}` and the section is saved without touching it
- **THEN** the value is saved unchanged

#### Scenario: Untouched formula
- **WHEN** an adventure with a formula the control can edit is loaded and saved without changes
- **THEN** the saved JSON is the same

### Requirement: Starting colours of each place
A colour of a section SHALL offer as its start only what the game knows when it reads it: the base colour, fixed colours; the background, also the map's colour; the styles and the game's graphics, also the background's; and the game's walls, also the colour generated for the cell.

#### Scenario: Base colour
- **WHEN** the author opens the starting colours of the base colour
- **THEN** the map's colour is not among them

#### Scenario: Snake
- **WHEN** the author edits the colour of the snake's head
- **THEN** the map's and the background's are offered, and the one generated for the cell is not
