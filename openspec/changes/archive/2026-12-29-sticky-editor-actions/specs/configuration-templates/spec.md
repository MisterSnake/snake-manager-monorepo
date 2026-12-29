## MODIFIED Requirements

### Requirement: Map section templates are saved with the section
Editing the body of a map section template MUST enable the section's Save and Cancel buttons, and saving the section MUST write what was typed into the template, without a separate step. Opening a section MUST NOT enable the buttons.

#### Scenario: Edit and save
- **GIVEN** a map section template with an empty body
- **WHEN** the author turns on the colour variation inside the template and saves the section
- **THEN** the template is saved with `color_variation` in its body

#### Scenario: Nothing edited
- **WHEN** the author opens a section that defines a map section template
- **THEN** the Save and Cancel buttons are not available
