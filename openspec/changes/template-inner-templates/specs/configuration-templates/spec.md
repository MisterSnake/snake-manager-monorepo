# Spec Delta

## MODIFIED Requirements

### Requirement: Removing a template in use
Deleting or renaming a template SHALL list its uses, including those inside inner templates, and ask for confirmation; on rename, its uses SHALL be renamed too.

#### Scenario: Renaming
- **WHEN** the author renames "golden" to "gold" while two items use it
- **THEN** both items reference "gold"

#### Scenario: Use inside an inner template
- **WHEN** the author renames the map template "extra" while the inner template "bonus" of "golden" uses it
- **THEN** the confirmation lists that use, and "bonus" references the new name

### Requirement: Collapsed templates
Each template of a section's list SHALL be collapsible. Those loaded MUST start collapsed, and one the author has just added MUST start open so it can be edited. A collapsed template shows its name as read-only text, its type, how many inner templates it holds, and the buttons to convert and remove it; its body and inner templates are hidden, not discarded, so unsaved edits are kept. A template with an empty or repeated name MUST be shown open, since its name has to be fixed. Inner templates follow the same rules within their container.

#### Scenario: Collapsed by default
- **WHEN** the author opens a section that defines templates
- **THEN** every template is collapsed and its name cannot be edited

#### Scenario: Add template
- **WHEN** the author adds a template
- **THEN** the new template is shown open, with its name and body editable

#### Scenario: Opening to rename
- **WHEN** the author opens a template
- **THEN** its name can be edited and its body and inner templates are shown

#### Scenario: Repeated name
- **WHEN** two templates of a section have the same name
- **THEN** the repeated one is shown open with the message that explains it

#### Scenario: Loaded inner templates
- **WHEN** the author opens a template that holds inner templates
- **THEN** each inner template is collapsed
