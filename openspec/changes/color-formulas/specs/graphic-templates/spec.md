# Spec Delta

## ADDED Requirements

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
