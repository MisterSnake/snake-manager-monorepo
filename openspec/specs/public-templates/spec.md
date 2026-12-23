# public-templates Specification

## Purpose

Lets users publish frozen, versioned copies of their user templates for anyone to use, find and use templates published by others, and lets creators and moderators stop new uses of a published template.

## Requirements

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

### Requirement: Public name on first publication
The first publication of a user template SHALL ask for its public name, prefilled with the user template's name, and store it as the user template's `public_name`. The public name MUST NOT change afterwards, MUST be unique among the public names of the same creator (case ignored), and SHALL be every version's `template_name`.

#### Scenario: First publication
- **WHEN** the user publishes "Golden fruit" for the first time and accepts the suggested public name
- **THEN** the public template is named "Golden fruit", and the user template's `public_name` is "Golden fruit"

#### Scenario: Later publication
- **WHEN** the user publishes the same user template again after renaming it to "Gold v2"
- **THEN** the new version is still named "Golden fruit", and no public name is asked

#### Scenario: Public name already used by the creator
- **WHEN** the creator already has a public template named "Golden fruit" from another user template
- **THEN** that public name is refused and another one is asked for

### Requirement: Versions
Each publication SHALL create a new public template with `template_version` one more than the user template's `last_published_version` (the first is 1), set the user template's `last_published_version`, and set its `last_published_hash` to the hash of the published version (body and inner templates; the body alone when there are none), and keep earlier versions as separate public templates.

#### Scenario: Second publication
- **WHEN** a user template with `last_published_version` 1 is changed, saved and published
- **THEN** a new public template with version 2 and its own id is created, version 1 still exists, and the user template's `last_published_version` is 2

### Requirement: Offer to disable earlier versions
After publishing a version, the editor SHALL offer to disable the user template's earlier versions that are still available.

#### Scenario: Disabling earlier versions
- **WHEN** the user publishes version 3 and accepts the offer
- **THEN** versions 1 and 2 become disabled and version 3 is available

### Requirement: Checking public template dependencies on publication
On publication the server SHALL check every public template the body refers to, directly or through their dependencies. A `removed` or unknown one MUST refuse the publication with an error naming it. A `disabled` direct reference MUST refuse it and the editor SHALL offer the other available versions of that template, latest first, to replace it.

#### Scenario: Disabled dependency with a newer version
- **WHEN** the body refers to version 1 of "Safe strategy", which is disabled, and version 3 is available
- **THEN** publishing is refused and the editor offers version 3 first as a replacement

#### Scenario: Removed dependency
- **WHEN** a dependency of a referenced public template is removed
- **THEN** publishing is refused with an error naming it, saying the template cannot be published

### Requirement: Dependency list of a published template
A public template's `template_dependency_list` SHALL list every public template it refers to, directly or through their dependencies, as computed by the server, and the user template's list MUST be updated the same way when it is saved.

#### Scenario: Transitive dependency
- **WHEN** the body refers to public template P, which refers to public template Q
- **THEN** the published template's list holds P and Q

### Requirement: States
A public template SHALL be `available` when published. Its creator MAY switch it between `available` and `disabled`. Only a moderation script run by the operators MAY set `removed`. A disabled template refuses new uses and keeps existing ones valid. A removed one is no longer served.

#### Scenario: Creator disables a version
- **WHEN** the creator disables version 2
- **THEN** sections that already used version 2 keep working, and no section can start using it

#### Scenario: Moderation
- **WHEN** the operators run the moderation script on a public template
- **THEN** its state becomes `removed`, and the creator cannot make it available again

### Requirement: Public Templates list
The nav bar SHALL offer a Public Templates entry. It lists the `available` public templates, filtered by creator name or "Created by Me", by type, and by version or "Latest" (only the newest available version of each template). The list starts with "Created by Me" chosen. While it is chosen, the user MAY also choose "Show disabled templates", unchosen at first, which adds their own disabled templates, marked as such.

#### Scenario: Latest only
- **WHEN** "Golden fruit" has available versions 1 and 2 and the user chooses "Latest"
- **THEN** only version 2 of "Golden fruit" is listed

#### Scenario: Opening the list
- **WHEN** the user opens Public Templates
- **THEN** "Created by Me" is chosen and only their own templates are listed

#### Scenario: Show disabled templates
- **WHEN** the user has "Created by Me" chosen and chooses "Show disabled templates"
- **THEN** their disabled templates are listed too, marked "Disabled"

#### Scenario: Without Created by Me
- **WHEN** "Created by Me" is not chosen
- **THEN** "Show disabled templates" cannot be chosen and nobody's disabled templates are listed

#### Scenario: Created by Me
- **WHEN** the user chooses "Created by Me"
- **THEN** only their own available public templates are listed

### Requirement: Public template detail
The detail of a public template SHALL show its name, description, creator name, publication date, version, type, its parameters with their default values, and the name and type of each of its inner templates. The editor MUST NOT show its body nor the bodies of its inner templates.

#### Scenario: Opening a detail
- **WHEN** the user opens a public template from the list
- **THEN** the detail shows those fields, parameters and inner template names and types, and no body

### Requirement: Creator manages their versions
On the detail of a public template they created, the user SHALL be able to disable it, or make it available again when it is disabled. The detail of a user template SHALL list its published versions with their states and the same actions, so disabled versions, which the public list hides, stay reachable.

#### Scenario: Re-enabling a hidden version
- **WHEN** the creator opens the user template whose version 1 is disabled
- **THEN** version 1 is listed as disabled with an action to make it available again

#### Scenario: Another creator's template
- **WHEN** the user opens a public template created by someone else
- **THEN** no enable or disable action is shown, and the API refuses a state change from them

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

### Requirement: Preview of a public graphic
The detail of a public graphic template, and its row in the list, SHALL show its preview, and the detail SHALL let the user try its parameters. The editor MUST NOT show its JSON.

#### Scenario: Trying before using
- **WHEN** a user opens another creator's public wall graphic and changes its colour parameter
- **THEN** the preview shows the new colour and nothing is saved

### Requirement: Access to a public graphic
The API SHALL give the content needed to draw a public graphic template only for graphic types, to its creator in any state, and to other signed-in users while it is available or used in one of their adventures. Every other public template response MUST still hold no body.

#### Scenario: Public Fruit template
- **WHEN** the content of a public Fruit template is asked for
- **THEN** the API refuses it

#### Scenario: Disabled graphic not in use
- **WHEN** a user asks for a disabled graphic of another creator that none of their adventures uses
- **THEN** the API answers as if it did not exist
