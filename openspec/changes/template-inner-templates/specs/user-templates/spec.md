# Spec Delta

## MODIFIED Requirements

### Requirement: User template data
A user template SHALL belong to one user and hold: id, `name`, `public_name` (empty until first published), `enabled`, `description`, `creation_date`, `modification_date`, `template_type`, `template` (the body), `inner_templates` (empty at first), `template_hash`, `last_published_hash`, `last_published_version` (starts at 0) and `template_dependency_list`. Only its owner MUST be able to read or change it.

#### Scenario: New user template
- **WHEN** a user creates a user template
- **THEN** it is stored with `enabled` true, empty `public_name`, no inner templates, `last_published_version` 0, equal creation and modification dates, and a `template_hash` computed from its body

#### Scenario: Another user's template
- **WHEN** a user asks the API for a user template owned by someone else
- **THEN** the API answers as if it did not exist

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
