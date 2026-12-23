# Spec Delta

## MODIFIED Requirements

### Requirement: Template types
A user template SHALL be a Fruit template (an item, `fruit_item`), a Failure Strategy List (`fail_strategy_list`) or one of the graphic types of `graphic-templates`. The type is chosen when the template is created and MUST NOT change afterwards. Its body MAY declare parameters, as a local template can.

#### Scenario: Creating a template
- **WHEN** the user presses Create Template on My Templates
- **THEN** the editor asks for the type, offering exactly Fruit template and Failure Strategy List, and opens that type's editor for the body

#### Scenario: Parameter in a body
- **WHEN** a Fruit template's score is a parameter with default 10
- **THEN** the template is saved with the parameter, and a use of it can set the score

### Requirement: Detail and editing
Selecting a user template SHALL open its detail, from which the user can edit its name, description and, unless it is a graphic, its body, and save the changes. Leaving with unsaved changes MUST ask for confirmation.

#### Scenario: Edit and save
- **WHEN** the user opens a template's detail, changes its body and saves
- **THEN** the new body is stored and adventures of that user that use it get the new body the next time they are expanded

#### Scenario: Detail of a graphic
- **WHEN** the user opens the detail of a graphic user template
- **THEN** its name and description can be edited, and its preview and parameters are shown instead of a body editor

### Requirement: Convert a local template into a user template
The template library of a map or global section SHALL offer to convert a local template of a supported type into a user template. The user chooses the new template's name (default: the local name) and confirms; its uses, in every section that sees it, are then rewritten as uses of the new user template, and the local definition is removed.

#### Scenario: Converting a Fruit template
- **WHEN** a map defines the local Fruit template "gold" used by two items, and the user converts it as "Golden fruit"
- **THEN** a user template "Golden fruit" is created with the same body, both items now use it, and the map no longer defines "gold"

#### Scenario: Name already used
- **WHEN** the chosen name is already one of the user's templates
- **THEN** the conversion is refused before anything changes

#### Scenario: Unsupported type
- **WHEN** a local template's type is not one a user template can have
- **THEN** the convert action is not offered for it
