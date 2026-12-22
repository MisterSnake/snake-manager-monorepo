# Spec Delta

## ADDED Requirements

### Requirement: User templates become inner templates on publication
The server SHALL build the version to publish from the saved user template: every user template it reaches MUST become an inner template of the published version, with its own inner templates, named by the rule of `inner-templates`, and every `user_template` reference MUST become an `inner_template` reference with the same parameter values and overrides. Public template references MUST stay as they are.

#### Scenario: Fruit template using a user strategy list
- **WHEN** the user publishes the Fruit template "gold", whose `fail` refers to the user template "safe" with one parameter value set, and "gold" has its own parameter "points"
- **THEN** the published version holds "safe" as an inner template, its `fail` is `{inner_template: {template_name: 'safe', ...that value}}`, and "points" is still a parameter

#### Scenario: Chain of user templates
- **WHEN** "gold" uses "safe" and "safe" uses the user template "retry"
- **THEN** the published version holds the inner templates "safe" and "retry", "safe"'s body uses `{inner_template: 'retry'}`, and no `user_template` reference is left

#### Scenario: Publishing does not need the engine
- **WHEN** the engine cannot be loaded and the user publishes a template that uses other user templates
- **THEN** the publication succeeds

### Requirement: Publication preview
Before publishing, the editor SHALL ask the server for the version it would publish and show the inner templates it would hold and the renames made, and whether that version is the one published last. The publication request MUST NOT carry a body: the server MUST publish what it builds from the saved templates.

#### Scenario: Preview with renames
- **WHEN** the user opens Publish for "A", whose inner template "b1" clashes with an inner template of the user template "B" it uses
- **THEN** the dialog lists the inner templates of the version to publish and says "b1" of "B" becomes "B__b1"

## MODIFIED Requirements

### Requirement: Public template data
A public template SHALL be one published version of a user template, holding: id, `publication_date`, `user_id`, `user_template_id`, `template_version`, `template_type`, `creator_name`, `template_name`, `description`, `state`, the body, `inner_templates` and `template_dependency_list`. Its body, inner templates, name, type and version MUST NOT change after publication.

#### Scenario: Published version is frozen
- **WHEN** the creator edits and saves the user template after publishing version 1
- **THEN** version 1's body is unchanged

#### Scenario: Used user template edited later
- **WHEN** the creator edits the user template "safe" after publishing "gold", which holds "safe" as an inner template
- **THEN** the published version's inner template "safe" is unchanged

### Requirement: When a user template can be published
Publish SHALL be offered on the user template's detail, and the server MUST accept a publication only when the template has no unsaved changes, is enabled, and the hash of the version to publish (body and inner templates) differs from its `last_published_hash`, so a change in a user template it uses also allows a new version. Otherwise the editor says which condition is missing. While there are unsaved changes, or the version to publish is the one published last, the editor SHALL show Publish as unavailable and say which of the two it is.

#### Scenario: Unsaved changes
- **WHEN** the user has edited the body without saving
- **THEN** Publish cannot be chosen and the editor says to save first

#### Scenario: Unchanged since the last version
- **WHEN** the user opens a saved template whose version to publish is the one published last
- **THEN** Publish cannot be chosen and the editor says there are no changes since the last published version

#### Scenario: Nothing new to publish
- **WHEN** neither the user template nor the user templates it uses have changed since its last publication
- **THEN** publishing is refused with a message saying this version is already published

#### Scenario: A used template changed
- **WHEN** only the user template "safe", used by the published "gold", has changed since "gold" was last published
- **THEN** "gold" can be published as a new version that holds the new "safe"

#### Scenario: Disabled template
- **WHEN** the user template is disabled
- **THEN** publishing is refused until it is enabled

### Requirement: Versions
Each publication SHALL create a new public template with `template_version` one more than the user template's `last_published_version` (the first is 1), set the user template's `last_published_version`, and set its `last_published_hash` to the hash of the published version (body and inner templates; the body alone when there are none), and keep earlier versions as separate public templates.

#### Scenario: Second publication
- **WHEN** a user template with `last_published_version` 1 is changed, saved and published
- **THEN** a new public template with version 2 and its own id is created, version 1 still exists, and the user template's `last_published_version` is 2

### Requirement: Public template detail
The detail of a public template SHALL show its name, description, creator name, publication date, version, type, its parameters with their default values, and the name and type of each of its inner templates. The editor MUST NOT show its body nor the bodies of its inner templates.

#### Scenario: Opening a detail
- **WHEN** the user opens a public template from the list
- **THEN** the detail shows those fields, parameters and inner template names and types, and no body

## REMOVED Requirements

### Requirement: Consolidation of user templates
**Reason**: Publishing no longer melts the user templates it uses into the body with the engine's resolver; the server turns them into inner templates of the published version.
**Migration**: See "User templates become inner templates on publication" and "Publication preview". Versions published before this change keep their consolidated bodies and stay valid.
