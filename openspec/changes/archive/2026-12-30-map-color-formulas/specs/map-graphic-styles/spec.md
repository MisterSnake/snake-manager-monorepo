# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Style of the beveled blocks
Global and map sections SHALL offer the proportion of the bevel (0 to 50) and the tints of its sides. Each tint has a side and does one of three things: "Lighten or darken" by an amount (-255 to 255), "Mix with a colour" or "Lighten with a colour", these with an intensity (0 to 100). A tint with a colour and no `blend` MUST be shown as "Mix with a colour" and saved as it was.

#### Scenario: Usual bevel
- **WHEN** the author turns on the tints
- **THEN** the list starts with left +10, top +20, right -20 and bottom -30

#### Scenario: Tint that only lightens
- **WHEN** the author changes a tint from "Mix with a colour" to "Lighten with a colour"
- **THEN** it keeps its colour and intensity, is saved with `blend: "screen"`, and the sample shows no side darker than the block because of it
