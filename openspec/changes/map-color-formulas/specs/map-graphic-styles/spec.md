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
