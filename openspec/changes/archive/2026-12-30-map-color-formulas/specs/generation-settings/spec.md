# Spec Delta

## MODIFIED Requirements

### Requirement: Base colour
The base colour SHALL be edited with a colour picker and saved as `{red, green, blue}` with whole numbers from 0 to 255. It SHALL also take the steps of a colour formula.

#### Scenario: Picking a colour
- **WHEN** the author picks `#8040C0`
- **THEN** the section is saved with `base_color: {red: 128, green: 64, blue: 192}`

#### Scenario: Missing channel
- **WHEN** a section was loaded with `base_color: {red: 200}`
- **THEN** the picker shows `#C80000`

#### Scenario: A hue per level
- **WHEN** the author adds to the base colour of the global section a step that turns the hue by "Map level times 30"
- **THEN** it is saved as `{rotate_hue: {color: {red, green, blue}, degrees: {multiply: ["{{map_current_level}}", 30]}}}`, and each map of a test has its own hue

#### Scenario: Previews of a formula
- **WHEN** the author changes the amount of a step of the base colour
- **THEN** the samples, the previews and the board of the section follow the resulting colour before it is saved
