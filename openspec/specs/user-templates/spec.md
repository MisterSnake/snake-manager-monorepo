# user-templates Specification

## Purpose

A personal library of templates that a user owns, edits and reuses across all of their adventures, managed from the My Templates page.

## Requirements

### Requirement: User template data
A user template SHALL belong to one user and hold: id, `name`, `public_name` (empty until first published), `enabled`, `description`, `creation_date`, `modification_date`, `template_type`, `template` (the body), `inner_templates` (empty at first), `template_hash`, `last_published_hash`, `last_published_version` (starts at 0) and `template_dependency_list`. Only its owner MUST be able to read or change it.

#### Scenario: New user template
- **WHEN** a user creates a user template
- **THEN** it is stored with `enabled` true, empty `public_name`, no inner templates, `last_published_version` 0, equal creation and modification dates, and a `template_hash` computed from its body

#### Scenario: Another user's template
- **WHEN** a user asks the API for a user template owned by someone else
- **THEN** the API answers as if it did not exist

### Requirement: Template types
A user template SHALL be a Fruit template (an item, `fruit_item`), a Failure Strategy List (`fail_strategy_list`) or one of the graphic types of `graphic-templates`. The type is chosen when the template is created and MUST NOT change afterwards. Its body MAY declare parameters, as a local template can.

#### Scenario: Creating a template
- **WHEN** the user presses Create Template on My Templates
- **THEN** the editor asks for the type, offering exactly Fruit template and Failure Strategy List, and opens that type's editor for the body

#### Scenario: Parameter in a body
- **WHEN** a Fruit template's score is a parameter with default 10
- **THEN** the template is saved with the parameter, and a use of it can set the score

### Requirement: Unique names per user
A user template's `name` SHALL be unique among the templates of the same user, ignoring case. The API MUST refuse to create or rename a template to a name the user already uses.

#### Scenario: Repeated name
- **WHEN** a user who has a template named "Golden fruit" creates another named "golden FRUIT"
- **THEN** the save is refused with a message saying the name is in use

#### Scenario: Same name for another user
- **WHEN** two different users each create a template named "Golden fruit"
- **THEN** both are saved

### Requirement: Hash follows saved changes
`template_hash` SHALL be computed by the server from the saved body and inner templates, and MUST change when, and only when, a save changes the body or the inner templates. A template without inner templates MUST keep the hash of its body alone. `modification_date` SHALL change on every save that changes the template.

#### Scenario: Body edited
- **WHEN** the user changes a value in the body and saves
- **THEN** `template_hash` and `modification_date` change

#### Scenario: Inner template edited
- **WHEN** the user changes a value in one of the template's inner templates and saves
- **THEN** `template_hash` and `modification_date` change

#### Scenario: Only the description edited
- **WHEN** the user changes only the description and saves
- **THEN** `template_hash` stays the same and `modification_date` changes

#### Scenario: Template saved before inner templates existed
- **WHEN** a user template without inner templates is read after this change
- **THEN** its `template_hash` is the one it had before

### Requirement: My Templates list
The nav bar SHALL offer a My Templates entry for signed-in users. It opens the list of the user's templates, showing for each its name, type, whether it is enabled, its modification date and, for a graphic, a small preview, with a Create Template button. The list SHALL be ordered by name, ignoring case, and the user can order it by modification date instead, newest or oldest first, and show only one type. Disabled templates SHALL be hidden until the user unchecks Hide disabled.

#### Scenario: Opening My Templates
- **WHEN** a signed-in user with three templates, one disabled, opens My Templates
- **THEN** Hide disabled is checked and the two enabled ones are listed

#### Scenario: Showing the disabled ones
- **WHEN** that user unchecks Hide disabled
- **THEN** the three are listed and the disabled one is marked as disabled

#### Scenario: Order of the list
- **WHEN** the user opens the list, and then orders it by date, newest first
- **THEN** it is ordered by name at first, and then by modification date with the latest on top

#### Scenario: Filtering by type
- **WHEN** the user chooses the type Wall graphic
- **THEN** only the wall graphics are listed, in the chosen order

#### Scenario: Preview of a graphic
- **WHEN** the list has a Fruit template and an item graphic
- **THEN** the row of the graphic shows it drawn, and the other row shows no preview

### Requirement: Detail and editing
Selecting a user template SHALL open its detail, from which the user can edit its name, description and, unless it is a graphic, its body, and save the changes. Leaving with unsaved changes MUST ask for confirmation.

#### Scenario: Edit and save
- **WHEN** the user opens a template's detail, changes its body and saves
- **THEN** the new body is stored and adventures of that user that use it get the new body the next time they are expanded

#### Scenario: Detail of a graphic
- **WHEN** the user opens the detail of a graphic user template
- **THEN** its name and description can be edited, and its preview and parameters are shown instead of a body editor

### Requirement: Enable and disable instead of delete
The user SHALL be able to disable and enable each of their templates. A user template MUST NOT be deleted. A disabled template stays readable and editable by its owner.

#### Scenario: Disabling
- **WHEN** the user disables a template
- **THEN** it is marked disabled in the list and is no longer offered for new uses (see `template-references`)

#### Scenario: No delete action
- **WHEN** the user looks at a template's detail
- **THEN** there is no delete action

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

### Requirement: Converting the local templates it uses
When the local template being converted uses other local templates, directly or through each other, the editor SHALL list them and copy each one, with its own inner templates, as an inner template of the new user template, of any type, following the naming rule of `inner-templates` and rewriting the uses between them as inner template uses. The local templates it uses MUST stay defined and unchanged. A single user template MUST be created. The user can cancel.

#### Scenario: Template that uses another one
- **WHEN** the local Fruit template "gold" uses the local Failure Strategy List "safe", and the user converts "gold"
- **THEN** the editor lists "safe" as brought along; after confirming, one user template "gold" is created holding the inner template "safe", its `fail` refers to `{inner_template: 'safe'}`, and the section still defines "safe"

#### Scenario: Blocked conversion
- **WHEN** "gold" uses the local template "safe", and "safe" uses "gold"
- **THEN** the conversion is refused, naming the cycle, and nothing changes

#### Scenario: Template of another type brought along
- **WHEN** "gold" uses a local template of type Condition
- **THEN** the condition becomes an inner template of the new user template and the conversion goes on

#### Scenario: Inner templates of the templates brought along
- **WHEN** "gold" has the inner template "edge" and uses "safe", which also has an inner template "edge"
- **THEN** the new user template holds "edge", "safe" and "safe__edge", and the confirmation lists that rename

### Requirement: Converting with references to disabled user templates
When the template being converted, or a local template it brings along, refers to a disabled user template, the editor SHALL offer to enable it or cancel the conversion.

#### Scenario: Enabling during conversion
- **WHEN** the converted template uses the disabled user template "safe" and the user chooses to enable it
- **THEN** "safe" is enabled and the conversion goes on

### Requirement: Badge of new templates
The My Templates entry of the nav bar SHALL show how many user templates were created since the user last opened the list, however they were created, and no badge when there are none. Opening the list, from any device, clears it.

#### Scenario: Saved from Unused graphics
- **WHEN** the user saves a snake's head and body from Unused graphics
- **THEN** the badge of My Templates shows 2, and it disappears when they open My Templates

#### Scenario: Converted from a map
- **WHEN** the user converts a map template into a user template
- **THEN** the badge of My Templates grows by 1

#### Scenario: Edited template
- **WHEN** the user edits a template they already had
- **THEN** the badge does not change
