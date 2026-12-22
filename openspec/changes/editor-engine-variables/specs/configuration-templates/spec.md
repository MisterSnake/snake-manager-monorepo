# Spec Delta

## ADDED Requirements

### Requirement: Collapsed templates
Each template of a section's list SHALL be collapsible. Those loaded MUST start collapsed, and one the author has just added MUST start open so it can be edited. A collapsed template shows its name as read-only text, its type, and the buttons to convert and remove it; its body is hidden, not discarded, so unsaved edits are kept. A template with an empty or repeated name MUST be shown open, since its name has to be fixed.

#### Scenario: Collapsed by default
- **WHEN** the author opens a section that defines templates
- **THEN** every template is collapsed and its name cannot be edited

#### Scenario: Add template
- **WHEN** the author adds a template
- **THEN** the new template is shown open, with its name and body editable

#### Scenario: Opening to rename
- **WHEN** the author opens a template
- **THEN** its name can be edited and its body is shown

#### Scenario: Repeated name
- **WHEN** two templates of a section have the same name
- **THEN** the repeated one is shown open with the message that explains it

### Requirement: Map section templates are saved with the section
Editing the body of a map section template MUST show the section's Save and Cancel buttons, and saving the section MUST write what was typed into the template, without a separate step. Opening a section MUST NOT show the buttons.

#### Scenario: Edit and save
- **GIVEN** a map section template with an empty body
- **WHEN** the author turns on the colour variation inside the template and saves the section
- **THEN** the template is saved with `color_variation` in its body

#### Scenario: Nothing edited
- **WHEN** the author opens a section that defines a map section template
- **THEN** the Save and Cancel buttons are hidden
