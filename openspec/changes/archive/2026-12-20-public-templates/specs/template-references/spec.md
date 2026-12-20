# Spec Delta

## ADDED Requirements

### Requirement: Public template reference form
An adventure or a user template SHALL refer to a public template with `{ public_template: "<id>" }`, where the id names one version, in the same places and with the same options as a `user_template` reference.

#### Scenario: Strategy list from a public template
- **WHEN** a section's failure strategy list is saved as `{ public_template: "p7" }` and "p7" is an available Failure Strategy List
- **THEN** the game uses p7's strategies for that section

### Requirement: Expanding public templates
Expansion SHALL turn each referenced public template, and every public template it depends on, into a local template definition named `__pt_<id>`, with the references rewritten as uses of that name, as for user templates. A disabled public template MUST still expand. A removed or unknown one MUST make the expansion fail with an error naming it.

#### Scenario: Public template with a dependency
- **WHEN** a map uses public template "p7", whose body refers to public template "p3"
- **THEN** the expanded configuration defines `__pt_p7` and `__pt_p3`, and `__pt_p7`'s body uses `{ template: "__pt_p3" }`

#### Scenario: Playing with a removed template
- **WHEN** a published adventure uses a public template that has been removed
- **THEN** playing it fails with a message naming the template, instead of starting the game

### Requirement: Public templates in the dependency lists
A section's computed `template_dependency_list` SHALL include each public template the section refers to directly, with its id, name, creator name and version.

#### Scenario: Map using a public template
- **WHEN** a map that uses version 1 of "Awesome Template" by "Creator name" is saved
- **THEN** the map's dependency list holds that template's id, "Awesome Template", "Creator name" and version 1

### Requirement: Disabled and removed public templates on save
A save SHALL accept a reference to a disabled public template in a section only if the same section (same id) had it in the previously stored version, as for user templates. A save that adds a reference to a removed or unknown public template MUST be refused. A section that already referred to a template that was removed later MAY still be saved; it is reported as invalid (see the alert).

#### Scenario: New use of a disabled public template
- **WHEN** a map that did not use "p7" adds it while "p7" is disabled
- **THEN** the save is refused with a message naming "p7" and the map

#### Scenario: Saving a map that holds a removed template
- **WHEN** a map used "p7" before it was removed and the author edits another field and saves
- **THEN** the save is accepted and the map is still reported as invalid

### Requirement: Public templates in user templates
A user template MAY refer to public templates. Converting a local template into a user template SHALL keep its public references, and the user template's dependency list SHALL hold every public template it reaches, directly or through dependencies. A disabled public reference MUST be refused unless it was already in that template; the editor then offers the other available versions, latest first.

#### Scenario: Converting with a public reference
- **WHEN** a local Fruit template whose `fail` refers to public template P, which depends on Q, is converted into a user template
- **THEN** the user template keeps the reference to P, and its dependency list holds P and Q

### Requirement: Picking a public template
The template picker SHALL show first the public templates of the matching type that the section already uses, and offer a search over the available public templates of that type, filtered by creator name, template name and version, where inspecting a result shows its description and parameters. A disabled public template MUST be offered only to sections that already use it, and a removed one never.

#### Scenario: Quick pick of a template in use
- **WHEN** the author opens the picker in a map that already uses "Awesome Template" v1
- **THEN** "Awesome Template" v1 is listed first, before the search

#### Scenario: Searching
- **WHEN** the author searches by creator "Creator name"
- **THEN** the results are that creator's available templates of the matching type, and each one can be inspected to read its description

### Requirement: Alert for disabled public templates in use
While a section is being edited, the editor SHALL show an alert for each disabled public template the section uses, saying it is no longer enabled and that this section may keep using it, and offering to look for an available version of it, latest first.

#### Scenario: Looking for an update
- **WHEN** the author opens a map that uses disabled "Awesome Template" v1 and accepts the offer while v2 is available
- **THEN** the editor offers v2 and, if the author picks it, the map's uses of v1 refer to v2

#### Scenario: The new version is not saved by itself
- **WHEN** the author picks v2
- **THEN** nothing is saved, and the author can save the change or cancel it

### Requirement: Message for a newer version of a public template in use
While a section is being edited, the editor SHALL tell, for each `available` public template the section uses that has a newer available version, that a new version is available, and offer to use the newest one. For a template that is not `available`, only its warning SHALL be shown.

#### Scenario: A newer version exists
- **WHEN** the author opens a map that uses "Awesome Template" v1 while v2 is available
- **THEN** the editor says a new version is available and offers v2, changing nothing by itself

#### Scenario: The warning has priority
- **WHEN** the map uses a disabled v1 while v2 is available
- **THEN** only the warning that v1 is no longer enabled is shown

### Requirement: Alert for removed public templates in use
While a section is being edited, the editor SHALL show an alert for each removed public template it uses, saying the template was removed and that the map is invalid until its uses are removed or replaced.

#### Scenario: Opening a map with a removed template
- **WHEN** the author opens a map that uses a removed public template
- **THEN** the map's editor shows the removal alert, and the map's Test reports the error instead of starting
